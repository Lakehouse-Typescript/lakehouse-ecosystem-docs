import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '@lakehouse-typescript/cassandra-typescript';
import { DeltaTable } from 'delta-typescript';
import { setTimeout as delay } from 'node:timers/promises';
import { createKafkaTestBroker } from 'kafka-platform/testing';
import { SchemaRegistryClient } from 'schema-registry-kafka/client';
import { SchemaRegistrySerde, SchemaFrameError } from 'schema-registry-kafka/serde';
import { InMemoryRegistryStore, SchemaRegistryHttpServer, SchemaRegistryService } from 'schema-registry-kafka/server';
import { CamelContext } from 'camel-typescript';
import { schemaRegistry } from 'camel-typescript/schema-registry';
import {
  CassandraSinkAdapter, DeltaSinkAdapter, KafkaLakehouseSink, SinkFanoutError, kafkaPlatformOffsetBounds, runKafkaClientSink, schemaRegistryMapper,
} from 'lakehouse-kafka';

const topic = 'orders';
const groupId = 'warehouse';
const source = { topic, groupId, topicIdentity: 'orders-test-1' };
const subject = topic + '-value';
const reader = { subject, version: 2 };

async function committed(client) {
  const offsets = await client.admin.groups.fetchOffsets({ groupId });
  return offsets.topics.find(t => t.name === topic)?.partitions[0]?.committedOffset;
}

// Wait for Kafka's own offset commit, which follows both destination writes.
async function consume(client, sink, start, target) {
  const stop = new AbortController();
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(10_000)]);
  const run = runKafkaClientSink(client, sink, {
    signal, maxBatchWaitMs: 0, fetchOffsetBounds: kafkaPlatformOffsetBounds(client.admin),
    consumerOptions: { groupProtocol: 'classic', fetchMaxWaitMs: 25 },
    onAssignment: starts => assert.equal(starts.get(0), start),
  });
  try {
    const wait = async () => {
      while (!signal.aborted && await committed(client) !== target) await delay(20);
      signal.throwIfAborted();
    };
    await Promise.race([run, wait()]);
  } finally {
    stop.abort();
    await run;
  }
  assert.equal(await committed(client), target);
}

// Return in-memory batches so callers can run a report after the stores close.
export async function recoverOrders() {
  const broker = await createKafkaTestBroker({ brokerOptions: {
    groupInitialRebalanceDelayMs: 0, offsetsTopicPartitions: 1, transactionStateTopicPartitions: 1,
  } });
  const store = new InMemoryRegistryStore();
  const registry = new SchemaRegistryHttpServer({ service: new SchemaRegistryService({ store }) });
  const camel = new CamelContext();
  const dir = await mkdtemp(join(tmpdir(), 'broker-orders-'));
  const history = join(dir, 'history');
  const path = join(dir, 'latest');
  let db;
  try {
    await registry.listen(0, '127.0.0.1');
    const baseUrl = 'http://127.0.0.1:' + registry.server.address().port;
    const client = new SchemaRegistryClient({ baseUrl });
    const serde = new SchemaRegistrySerde(client);
    const id = { name: 'id', type: 'string' };
    const currency = { name: 'currency', type: 'string', default: 'EUR' };
    const register = fields => client.registerSchema(subject, {
      schema: JSON.stringify({ type: 'record', name: 'Order', fields }),
    });
    const old = await register([id]);
    const current = await register([id, currency]);
    const orders = schemaRegistry(serde, { subject, reader, version: 2 });
    camel.from('direct:upgrade').unmarshal(orders).marshal(orders);
    await camel.start();
    // Both projections share one upgrade and one read of the resulting v2 frame.
    const writers = [];
    const project = schemaRegistryMapper({
      async decode(bytes, options) {
        const ex = await camel.request('direct:upgrade', bytes);
        writers.push(ex.properties.CamelSchemaRegistryId);
        const normalized = await serde.decode(ex.body, options);
        assert.equal(normalized.schemaId, current.id);
        return normalized;
      },
    }, { subject, reader });
    await DeltaTable.create(history, { type: 'struct', fields: [
      { name: 'offset', type: 'long', nullable: false, metadata: {} },
      { name: 'schemaId', type: 'integer', nullable: false, metadata: {} },
      { name: 'id', type: 'string', nullable: false, metadata: {} },
      { name: 'currency', type: 'string', nullable: false, metadata: {} },
    ] });
    db = openDatabase({ path });
    db.execute("CREATE KEYSPACE shop WITH replication = {'class':'SimpleStrategy','replication_factor':1}");
    db.execute('CREATE TABLE shop.orders (id text PRIMARY KEY, currency text)');
    async function connect() {
      const facts = new CassandraSinkAdapter(db.session('shop'), source, {
        name: 'facts', table: 'orders', columns: ['id', 'currency'],
      });
      const audit = new DeltaSinkAdapter(await DeltaTable.open(history), source, { name: 'audit' });
      const sink = new KafkaLakehouseSink(source, [
        { adapter: facts, mapRecord: project(({ value }) => value) },
        { adapter: audit, mapRecord: project(({ schemaId, value }, row) => ({
          offset: BigInt(row.offset), schemaId, id: value.id, currency: value.currency,
        })) },
      ], { writerEpoch: 1n });
      const offsets = () => Promise.all([facts, audit].map(async adapter =>
        (await adapter.checkpoint()).nextOffsets.get(0)));
      return { sink, offsets };
    }

    let kafka = broker.client();
    const send = (...pairs) => kafka.send({
      topic, messages: pairs.map(([key, value]) => ({ partition: 0, key, value })),
    });
    const a = await serde.encodeVersion(subject, 1, { id: 'A' });
    const b = await serde.encodeVersion(subject, 2, { id: 'B', currency: 'USD' });
    await send(['A', a], ['B', b], ['A', null]);
    const first = await connect();
    await consume(kafka, first.sink, 0n, 3n);
    assert.deepEqual(await first.offsets(), [3n, 3n]);
    db.close();
    await kafka.disconnectAsync();
    await broker.crash();
    await broker.restart();
    kafka = broker.client();
    assert.equal(await committed(kafka), 3n);
    await send(['C', await serde.encodeVersion(subject, 1, { id: 'C' })]);
    db = openDatabase({ path });
    const restored = await connect();
    await consume(kafka, restored.sink, 3n, 4n);
    // Decodes may finish out of order. The sinks still receive rows in offset order.
    assert.deepEqual(writers.toSorted(), [old.id, current.id, old.id].toSorted());

    // A malformed frame and the valid record behind it stay available for replay.
    await send(['D', Uint8Array.of(0, 0)], ['A', a]);
    await assert.rejects(consume(kafka, restored.sink, 4n, 6n), err => {
      assert.ok(err instanceof SinkFanoutError);
      for (const name of ['facts', 'audit']) assert.ok(err.statuses.get(name).error instanceof SchemaFrameError);
      return true;
    });
    const next = await committed(kafka);
    assert.deepEqual([...await restored.offsets(), next], [4n, 4n, 4n]);
    const rows = db.execute('SELECT * FROM shop.orders').rows;
    assert.deepEqual(rows.sort((a, b) => a.id.localeCompare(b.id)), [
      { id: 'A', currency: 'EUR' }, { id: 'B', currency: 'USD' }, { id: 'C', currency: 'EUR' },
    ]);
    const audit = await DeltaTable.open(history);
    const batches = await Array.fromAsync(audit.scanArrow({ batchSize: 2 }));
    const events = batches.flatMap(batch => batch.toArray()).sort((a, b) => Number(a.offset - b.offset));
    assert.deepEqual(events, rows.map((row, i) => ({ ...row, offset: [0n, 1n, 3n][i], schemaId: current.id })));
    console.log('A/EUR, B/USD, C/EUR. Restart resumed at 3. Both sinks and Kafka stopped at 4.');
    return { batches, rows, next };
  } finally {
    db?.close();
    await Promise.all([rm(dir, { force: true, recursive: true }), camel.stop(), broker.close(), registry.close().finally(() => store.close())]);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await recoverOrders();
