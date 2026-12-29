import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '@lakehouse-typescript/cassandra-typescript';
import { DeltaTable } from 'delta-typescript';
import { CassandraSinkAdapter, DeltaSinkAdapter, KafkaLakehouseSink, schemaRegistryMapper, SinkFanoutError } from 'lakehouse-kafka';
import { SchemaRegistryClient } from 'schema-registry-kafka/client';
import { SchemaRegistrySerde } from 'schema-registry-kafka/serde';
import { InMemoryRegistryStore, SchemaRegistryHttpServer, SchemaRegistryService } from 'schema-registry-kafka/server';

const dir = await mkdtemp(join(tmpdir(), 'orders-'));
const history = join(dir, 'history');
const path = join(dir, 'latest');
const source = { topic: 'orders', topicIdentity: 'orders-demo-1', groupId: 'shop' };
const subject = 'orders-value';
const reader = { subject, version: 2 };
const store = new InMemoryRegistryStore();
const registry = new SchemaRegistryHttpServer({ service: new SchemaRegistryService({ store }) });
let db;
try {
  await registry.listen(0, '127.0.0.1');
  const client = new SchemaRegistryClient({ baseUrl: 'http://127.0.0.1:' + registry.server.address().port });
  const serde = new SchemaRegistrySerde(client);
  const register = fields => client.registerSchema(subject, {
    schema: JSON.stringify({ type: 'record', name: 'Order', fields: [{ name: 'id', type: 'long' }, ...fields] }),
  });
  const v1 = await register([{ name: 'buyer', type: 'string' }]);
  const v2 = await register([
    { name: 'customer', aliases: ['buyer'], type: 'string' },
    { name: 'currency', type: 'string', default: 'EUR' },
  ]);
  const id = 9007199254740993n;
  const current = { id, customer: 'Alpha', currency: 'USD' };
  const records = [
    await serde.encodeVersion(subject, 1, { id, buyer: 'Zulu' }),
    await serde.encodeVersion(subject, 2, current),
    null,
  ].map((value, offset) => ({ topic: source.topic, partition: 0, offset, value }));

  let decodes = 0;
  const project = schemaRegistryMapper({
    decode(bytes, options) { decodes++; return serde.decode(bytes, options); },
  }, { reader });
  await DeltaTable.create(history, { type: 'struct', fields: [
    ['id', 'long'], ['customer', 'string'], ['currency', 'string'], ['writer', 'integer'],
  ].map(([name, type]) => ({ name, type, nullable: false, metadata: {} })) });
  db = openDatabase({ path });
  db.execute("CREATE KEYSPACE shop WITH replication = {'class':'SimpleStrategy','replication_factor':1}");
  // Start one column behind so that only the Delta transaction can commit.
  db.execute('CREATE TABLE shop.orders (id bigint PRIMARY KEY, customer text)');
  const connect = async () => {
    const delta = new DeltaSinkAdapter(await DeltaTable.open(history), source);
    const cassandra = new CassandraSinkAdapter(db.session('shop'), source, {
      table: 'orders', columns: ['id', 'customer', 'currency'],
    });
    const sink = new KafkaLakehouseSink(source, [
      { adapter: delta, mapRecord: project(({ value, schemaId }) => ({ ...value, writer: schemaId })) },
      { adapter: cassandra, mapRecord: project(({ value }) => value) },
    ], { writerEpoch: 1n, mappingConcurrency: 4 });
    return { sink, delta, cassandra };
  };
  const first = await connect();
  await assert.rejects(first.sink.processBatch(records), error => {
    assert.ok(error instanceof SinkFanoutError);
    assert.equal(error.statuses.get('delta').confirmed, true);
    assert.match(error.statuses.get('cassandra').error.message, /currency/i);
    return true;
  });
  assert.equal(decodes, 2);
  assert.equal((await first.delta.checkpoint()).nextOffsets.get(0), 3n);
  assert.equal((await first.cassandra.checkpoint()).initialized, false);
  assert.deepEqual(db.execute('SELECT * FROM shop.orders').rows, []);

  db.close();
  db = openDatabase({ path });
  db.execute('ALTER TABLE shop.orders ADD currency text');
  const retry = await connect();
  const result = await retry.sink.processBatch(records);
  assert.equal(result.safeOffsets.get(0), 3n);
  assert.equal(result.statuses.get('cassandra').insertedRows, 2);
  assert.equal(decodes, 4);

  db.close();
  db = openDatabase({ path });
  const replay = await connect();
  assert.equal((await replay.sink.processBatch(records)).safeOffsets.get(0), 3n);
  assert.equal(decodes, 4);
  assert.deepEqual(db.execute('SELECT * FROM shop.orders').rows, [current]);
  assert.deepEqual(await (await DeltaTable.open(history)).read(), [
    { id, customer: 'Zulu', currency: 'EUR', writer: v1.id },
    { ...current, writer: v2.id },
  ]);
  console.log('Two Delta events, one Cassandra order. Both resumed at 3. A full replay decoded zero records.');
} finally {
  db?.close();
  await registry.close();
  await store.close();
  await rm(dir, { force: true, recursive: true });
}
