import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  KafkaBrokerServer,
  formatKafkaStorage,
  generateKafkaUuid,
} from 'kafka-platform';
import { Kafka, logLevel } from 'kafkajs';
import { IcebergSinkAdapter } from 'lakehouse-kafka';
import { createSQLiteCatalogServer, bearerToken } from 'iceberg-catalog';
import { RestCatalog } from 'iceberg-typescript/rest';
import { defineSchema, required } from 'iceberg-typescript';
import { SqlSession, icebergRestCatalog } from 'iceberg-sql';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
const root = await mkdtemp(join(tmpdir(), 'pipeline-review-')),
  token = randomBytes(32).toString('hex');
const topic = 'review-orders',
  children = new Set();
let broker, server, producer, admin, catalog;
let stopProduction = false;
async function reserve() {
  const s = createServer();
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
}
function worker(file) {
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL(file, import.meta.url))],
    { cwd: process.cwd(), env: process.env, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const state = { child, output: '', failure: undefined };
  children.add(state);
  for (const stream of [child.stdout, child.stderr])
    stream.on('data', (d) => {
      state.output = (state.output + d).slice(-12000);
    });
  child.on('exit', (code, signal) => {
    state.failure = `${file} exited ${code ?? signal}`;
  });
  return state;
}
async function stop(state, signal = 'SIGKILL') {
  if (state.child.exitCode !== null || state.child.signalCode !== null) {
    children.delete(state);
    return;
  }
  const end = once(state.child, 'exit');
  state.child.kill(signal);
  const timeout = sleep(5000, undefined, { ref: false }).then(() => {
    if (state.child.exitCode === null && state.child.signalCode === null) {
      state.child.kill('SIGKILL');
    }
  });
  await Promise.race([end, timeout]);
  await end;
  children.delete(state);
}
async function count(name) {
  const x = await catalog.loadTableMetadata({ namespace: ['review'], name });
  const m = x.metadata;
  const id = m['current-snapshot-id'];
  const snap = m.snapshots?.find(
    (s) => String(s['snapshot-id']) === String(id),
  );
  return Number(snap?.summary?.['total-records'] ?? 0);
}
async function wait(label, predicate, ms = 90000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    for (const s of children)
      if (s.failure) throw new Error(s.failure + '\n' + s.output);
    if (await predicate()) return;
    await sleep(300);
  }
  throw new Error(
    'timeout ' +
      label +
      ' bronze=' +
      (await count('bronze')) +
      ' silver=' +
      (await count('silver')),
  );
}
try {
  const controlPort = await reserve(),
    logDirectory = join(root, 'kafka');
  const fixture = process.env.KAFKA_TEST_TLS_DIR;
  if (!fixture)
    throw new Error('Set KAFKA_TEST_TLS_DIR to the Kafka test TLS directory');
  const cert = await readFile(join(fixture, 'controller-ca.crt')),
    key = await readFile(join(fixture, 'controller-client.key'));
  await formatKafkaStorage({
    clusterId: generateKafkaUuid(),
    nodeId: 1,
    logDirectory,
    controllerEndpoint: {
      name: 'CONTROLLER',
      host: '127.0.0.1',
      port: controlPort,
    },
  });
  broker = new KafkaBrokerServer({
    logDirectory,
    host: '127.0.0.1',
    port: 0,
    controllerBindHost: '127.0.0.1',
    controllerTls: {
      cert,
      key,
      ca: cert,
      requestCert: true,
      rejectUnauthorized: true,
    },
  });
  const ba = await broker.start();
  server = await createSQLiteCatalogServer({
    database: join(root, 'catalog.sqlite'),
    warehouse: join(root, 'warehouse'),
    authenticate: bearerToken(token),
    authorizationManagement: { authorize: async () => true },
    logger: () => {},
  });
  const sa = await server.listen(0, '127.0.0.1'),
    url = `http://127.0.0.1:${sa.port}`,
    address = `127.0.0.1:${ba.port}`;
  Object.assign(process.env, {
    REVIEW_TOKEN: token,
    REVIEW_REST: url,
    REVIEW_BROKER: address,
    REVIEW_TOPIC: topic,
    REVIEW_CHECKPOINTS: join(root, 'checkpoints'),
  });
  catalog = await RestCatalog.connect(url, { token, allowLocalFileIO: true });
  await catalog.createNamespace(['review']);
  const bronzeSchema = defineSchema([
    required('id', 'long'),
    required('customer', 'int'),
    required('cents', 'long'),
    required('event_ms', 'long'),
    required('partition', 'int'),
    required('offset', 'long'),
  ]);
  const silverSchema = defineSchema([
    required('customer', 'int'),
    required('window_start', 'long'),
    required('total', 'long'),
    required('n', 'long'),
  ]);
  const bronzeTable = { namespace: ['review'], name: 'bronze' };
  await catalog.createTable(bronzeTable, bronzeSchema);
  await catalog.createTable(
    { namespace: ['review'], name: 'silver' },
    silverSchema,
  );
  const kafka = new Kafka({ brokers: [address], logLevel: logLevel.ERROR });
  admin = kafka.admin();
  producer = kafka.producer();
  await admin.connect();
  await producer.connect();
  const partitions = [0, 1, 2];
  await admin.createTopics({
    topics: [{ topic, numPartitions: partitions.length, replicationFactor: 1 }],
  });
  const base = Math.floor(Date.now() / 60000) * 60000,
    orders = [],
    oracle = new Map();
  for (let i = 0; i < 60000; i++) {
    const minute = Math.floor(i / 1000);
    const row = {
      id: i,
      customer: i % (minute === 59 ? 82 : 101),
      cents: (i * 37) % 10000,
      event_ms: base + minute * 60000 + (i % 1000) * 50,
    };
    orders.push(row);
    const w = Math.floor(row.event_ms / 60000) * 60000,
      k = row.customer + '|' + w;
    const v = oracle.get(k) ?? {
      customer: row.customer,
      window_start: w,
      total: 0,
      n: 0,
    };
    v.total += row.cents;
    v.n++;
    oracle.set(k, v);
  }
  let sent = 0,
    productionError,
    firstRestarted = false,
    secondRestarted = false;
  const producing = (async () => {
    for (let i = 0; i < orders.length && !stopProduction; i += 1000) {
      while (!stopProduction &&
        ((sent >= 25000 && !firstRestarted) ||
          (sent >= 50000 && !secondRestarted))) {
        await sleep(100);
      }
      if (stopProduction) break;
      const part = orders.slice(i, i + 1000);
      await producer.send({
        topic,
        messages: part.map((r) => ({
          partition: r.id % partitions.length,
          key: String(r.customer),
          value: JSON.stringify(r),
        })),
      });
      sent += part.length;
      await sleep(600);
    }
  })().catch((e) => {
    productionError = e;
  });
  let bronze = worker('./bronze.mjs'),
    silver = worker('./silver.mjs');
  await wait(
    'first checkpoint',
    async () => {
      if (productionError) throw productionError;
      return (
        sent >= 15000 &&
        (await count('bronze')) >= 12000 &&
        (await count('silver')) > 0
      );
    },
    180000,
  );
  const firstSilver = await count('silver');
  assert.ok(sent < 60000, 'producer still active at first kill');
  console.log(
    'first checkpoint',
    await count('bronze'),
    firstSilver,
    'sent',
    sent,
  );
  await stop(bronze);
  await stop(silver);
  console.log('killed bronze and silver during production');
  bronze = worker('./bronze.mjs');
  silver = worker('./silver.mjs');
  firstRestarted = true;
  await wait(
    'second checkpoint',
    async () => {
      if (productionError) throw productionError;
      return (
        sent >= 40000 &&
        (await count('bronze')) >= 32000 &&
        (await count('silver')) > firstSilver
      );
    },
    180000,
  );
  assert.ok(sent < 60000, 'producer still active at second kill');
  console.log(
    'second checkpoint',
    await count('bronze'),
    await count('silver'),
    'sent',
    sent,
  );
  await stop(bronze);
  console.log('killed bronze again during production');
  bronze = worker('./bronze.mjs');
  secondRestarted = true;
  await producing;
  if (productionError) {
    throw productionError;
  }

  // Send the sentinels separately so the last commit preserves the row count.
  await wait(
    'bronze orders',
    async () => (await count('bronze')) === orders.length,
    240000,
  );
  const { metadata: beforeMarkers } = await catalog.loadTableMetadata(bronzeTable);
  await producer.send({
    topic,
    messages: partitions.map((partition) => ({
      partition,
      value: JSON.stringify({
        sentinel: true,
        event_ms: base + 61 * 60000,
      }),
    })),
  });

  // Check each partition offset to confirm that bronze has checkpointed the sentinels.
  const bronzeSink = new IcebergSinkAdapter(catalog, bronzeTable, {
    topic,
    groupId: 'review-bronze',
    topicIdentity: 'review-orders-v1',
  });
  const ordersPerPartition = orders.length / partitions.length;
  const finalOffset = BigInt(ordersPerPartition) + 1n;
  await wait(
    'silver windows and bronze sentinel offsets',
    async () => {
      if ((await count('silver')) !== oracle.size) {
        return false;
      }
      const { nextOffsets } = await bronzeSink.checkpoint();
      return partitions.every((p) => nextOffsets.get(p) === finalOffset);
    },
    240000,
  );
  const bronzeCount = await count('bronze');
  assert.equal(bronzeCount, orders.length);
  console.log('published', bronzeCount, await count('silver'));
  const b = await catalog.loadTable(bronzeTable),
    s = await catalog.loadTable({ namespace: ['review'], name: 'silver' });
  assert.ok(
    b.metadata.snapshots.length > beforeMarkers.snapshots.length,
    'expected a checkpoint-only snapshot for the sentinels',
  );
  const ids = new Set(),
    parts = partitions.map(() => []);
  for await (const r of b.scan()) {
    const id = Number(r.id),
      p = Number(r.partition),
      off = Number(r.offset);
    assert.equal(ids.has(id), false);
    ids.add(id);
    parts[p].push(off);
    assert.equal(p, id % partitions.length);
    assert.equal(off, Math.floor(id / partitions.length));
    assert.equal(Number(r.customer), orders[id].customer);
    assert.equal(Number(r.cents), orders[id].cents);
    assert.equal(Number(r.event_ms), orders[id].event_ms);
  }
  assert.equal(ids.size, 60000);
  for (const p of parts) {
    p.sort((a, b) => a - b);
    assert.equal(p.length, ordersPerPartition);
    p.forEach((off, i) => assert.equal(off, i));
  }
  const actual = new Set();
  for await (const r of s.scan()) {
    const k = Number(r.customer) + '|' + Number(r.window_start),
      v = oracle.get(k);
    assert.ok(v, 'unexpected ' + k);
    assert.equal(actual.has(k), false);
    actual.add(k);
    assert.equal(Number(r.total), v.total);
    assert.equal(Number(r.n), v.n);
  }
  assert.equal(actual.size, oracle.size);
  console.log(
    'PASS bronze unique IDs and contiguous offsets',
    ids.size,
    'silver exact windows',
    actual.size,
    'three SIGKILLs',
  );
  const db = new SqlSession().attachCatalog(
    'lake',
    icebergRestCatalog(catalog),
    ['review'],
  );
  const cross = await db.query(
    `WITH rebuilt AS (SELECT customer, event_ms - (event_ms % 60000) AS window_start, SUM(cents) AS total, COUNT(*) AS n FROM bronze GROUP BY customer, event_ms - (event_ms % 60000)) SELECT COUNT(*) FROM rebuilt r FULL OUTER JOIN silver s ON r.customer=s.customer AND r.window_start=s.window_start WHERE r.customer IS NULL OR s.customer IS NULL OR r.total<>s.total OR r.n<>s.n`,
  );
  assert.equal(cross.rows[0][0], 0n);
  console.log('SQL full outer join mismatches', String(cross.rows[0][0]));
  const snapshots = await db.query('SELECT COUNT(*) FROM bronze.snapshots');
  assert.equal(snapshots.rows[0][0], BigInt(b.metadata.snapshots.length));
  const files = await Array.fromAsync(catalog.scanMetadata(bronzeTable, 'files'));
  const sqlFiles = await db.query('SELECT COUNT(*) FROM bronze.files');
  assert.equal(sqlFiles.rows[0][0], BigInt(files.length));
  console.log('SQL metadata counts match', snapshots.rows[0][0], sqlFiles.rows[0][0]);
  if (process.env.PYICEBERG_PYTHON) {
    const py = await promisify(execFile)(
      process.env.PYICEBERG_PYTHON,
      [fileURLToPath(new URL('./check.py', import.meta.url))],
      {
        env: { ...process.env, REVIEW_COUNT: '60000' },
        timeout: 180000,
        maxBuffer: 1000000,
      },
    );
    console.log(py.stdout.trim());
  }
} catch (err) {
  console.error('PIPELINE ERROR', err.stack);
  for (const s of children) console.error('WORKER LOG', s.output);
  process.exitCode = 1;
} finally {
  stopProduction = true;
  for (const s of [...children]) await stop(s, 'SIGTERM').catch(() => {});
  if (producer) await producer.disconnect().catch(() => {});
  if (admin) await admin.disconnect().catch(() => {});
  if (server) await server.close().catch(() => {});
  if (broker) await broker.close().catch(() => {});
  await rm(root, { recursive: true, force: true });
}
