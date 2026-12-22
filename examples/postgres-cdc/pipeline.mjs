import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { createSQLiteCatalogServer, bearerToken } from 'iceberg-catalog';
import { defineSchema, optional, required } from 'iceberg-typescript';
import { RestCatalog } from 'iceberg-typescript/rest';
import { Kafka } from 'kafkajs';
import pg from 'pg';

if (!process.env.DEMO_PG_URL) throw new Error('Set DEMO_PG_URL to a disposable PostgreSQL database.');
const url = new URL(process.env.DEMO_PG_URL);
const connection = {
  host: url.hostname, port: Number(url.port || 5432), database: decodeURIComponent(url.pathname.slice(1)),
  user: decodeURIComponent(url.username), ...(url.password && { password: decodeURIComponent(url.password) }),
};
const brokers = (process.env.DEMO_KAFKA_BROKERS ?? '127.0.0.1:9092').split(',');
const suffix = randomBytes(8).toString('hex');
const schema = `cdc_${suffix}`;
const topic = `cdc_${suffix}`;
const group = `cdc_${suffix}`;
const slot = `cdc_${suffix}`;
const publication = `cdc_${suffix}`;
const token = randomBytes(32).toString('hex');
const root = await mkdtemp(join(tmpdir(), 'postgres-iceberg-cdc-'));
const events = { namespace: ['demo'], name: 'events' };
const current = { namespace: ['demo'], name: 'items' };
const config = { connection, brokers, schema, topic, group, slot, publication, prefix: schema,
  checkpoint: join(root, 'source-checkpoint.json'), token, events };
const children = new Set();

function worker(file, overrides = {}) {
  const child = fork(new URL(file, import.meta.url), [], {
    env: { ...process.env, CDC_DEMO_CONFIG: JSON.stringify({ ...config, ...overrides }) },
    execArgv: [], stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  const state = { child, messages: [], output: '', stopped: false };
  children.add(state);
  child.on('message', (message) => state.messages.push(message));
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => { state.output = (state.output + chunk).slice(-12000); });
  }
  return state;
}

async function stop(state, signal = 'SIGTERM') {
  if (!state || state.stopped) return;
  state.stopped = true;
  children.delete(state);
  if (state.child.exitCode !== null || state.child.signalCode !== null) return;
  const exited = once(state.child, 'exit');
  if (signal === 'SIGTERM' && state.child.connected) state.child.send('stop');
  else state.child.kill(signal);
  const timer = setTimeout(() => state.child.kill('SIGKILL'), 5000);
  try { await exited; } finally { clearTimeout(timer); }
}

async function waitFor(label, predicate) {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    for (const state of children) {
      const error = state.messages.find((message) => message.type === 'error');
      if (error || state.child.exitCode !== null || state.child.signalCode !== null) {
        throw new Error(`${label} stopped: ${error?.message ?? state.output}`);
      }
    }
    const value = await predicate();
    if (value) return value;
    await delay(100);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function hashes(rows) {
  return rows.map(({ id, name }) => [id, createHash('sha256').update(JSON.stringify([id, name])).digest('hex')]);
}

const database = new pg.Client(connection);
const kafka = new Kafka({ clientId: 'postgres-cdc-check', brokers });
const admin = kafka.admin();
let server, catalog, client;
let topicCreated = false;
let databaseConnected = false;
let adminConnected = false;
try {
  await database.connect();
  databaseConnected = true;
  await database.query(`CREATE SCHEMA "${schema}"`);
  await database.query(`CREATE TABLE "${schema}".items (id integer PRIMARY KEY, name text NOT NULL)`);
  await database.query(`INSERT INTO "${schema}".items VALUES (1, 'one'), (2, 'two')`);
  await admin.connect();
  adminConnected = true;
  topicCreated = await admin.createTopics({ waitForLeaders: true,
    topics: [{ topic, numPartitions: 1, replicationFactor: 1 }] });
  assert.equal(topicCreated, true);

  server = await createSQLiteCatalogServer({
    database: join(root, 'catalog.sqlite'), warehouse: join(root, 'warehouse'),
    authenticate: bearerToken(token), authorizationManagement: { authorize: async () => true }, logger: () => {},
  });
  const address = await server.listen(0, '127.0.0.1');
  config.catalog = `http://127.0.0.1:${address.port}`;
  catalog = await RestCatalog.connect(config.catalog, { token, allowLocalFileIO: true });
  await catalog.createNamespace(['demo']);
  await catalog.createTable(events, defineSchema([
    required('id', 'int'), optional('name', 'string'), required('op', 'string'), required('kafka_offset', 'long'),
  ]));
  await catalog.createTable(current, defineSchema([required('id', 'int'), required('name', 'string')]));

  let source = worker('./source.mjs');
  await waitFor('initial snapshot checkpoint', async () => {
    try { return JSON.parse(await readFile(config.checkpoint, 'utf8')).snapshotCompleted; }
    catch (error) { if (error.code === 'ENOENT') return false; throw error; }
  });
  let sink = worker('./sink.mjs', { crashAfterCommit: true });
  const committed = await waitFor('Iceberg commit', () => sink.messages.find((message) => message.type === 'iceberg-committed'));
  assert.ok(committed.rows > 0);
  await stop(sink, 'SIGKILL');
  await stop(source, 'SIGKILL');
  await waitFor('replication slot release', async () => {
    const result = await database.query('SELECT active FROM pg_replication_slots WHERE slot_name = $1', [slot]);
    return result.rows[0]?.active === false;
  });
  await database.query(`BEGIN;
    UPDATE "${schema}".items SET name = 'updated' WHERE id = 1;
    INSERT INTO "${schema}".items VALUES (3, 'three');
    DELETE FROM "${schema}".items WHERE id = 2;
    COMMIT;`);
  source = worker('./source.mjs');
  sink = worker('./sink.mjs');
  await waitFor('replayed CDC events', async () => {
    const high = (await admin.fetchTopicOffsets(topic))[0]?.high;
    if (BigInt(high ?? 0) < 6n) return false;
    const offsets = await admin.fetchOffsets({ groupId: group, topics: [topic] });
    return offsets[0]?.partitions[0]?.offset === high;
  });
  await stop(source);
  await stop(sink);

  const changes = await Array.fromAsync(catalog.scan(events));
  changes.sort((a, b) => a.kafka_offset < b.kafka_offset ? -1 : a.kafka_offset > b.kafka_offset ? 1 : 0);
  assert.equal(changes.length, 6);
  assert.equal(new Set(changes.map(({ kafka_offset }) => String(kafka_offset))).size, 6);
  assert.deepEqual(changes.map(({ op }) => op), ['r', 'r', 'u', 'c', 'd', 't']);

  // Apply each event to the current table, preserving Iceberg snapshots.
  for (const change of changes) {
    const deleted = change.op === 'd' || change.op === 't';
    await catalog.mergeInto(current, [{ id: change.id, name: change.name ?? '' }], {
      keys: ['id'],
      whenMatched: (_target, row) => deleted ? { action: 'delete' } : { action: 'update', values: { name: row.name } },
      whenNotMatched: (row) => deleted ? undefined : row,
    });
  }

  const mcp = new Client({ name: 'postgres-cdc-check', version: '1.0.0' });
  const require = createRequire(import.meta.url);
  const mcpEntry = join(require.resolve('lakehouse-mcp/package.json'), '..', 'dist/index.js');
  await mcp.connect(new StdioClientTransport({ command: process.execPath, args: [mcpEntry], env: {
    PATH: process.env.PATH ?? '', ICEBERG_CATALOG_URL: config.catalog, ICEBERG_TOKEN: token,
    ICEBERG_ALLOW_LOCAL_FILE_IO: 'true',
  } }));
  let result;
  try {
    result = await mcp.callTool({ name: 'query_table', arguments: {
      namespace: current.namespace, table: current.name, sql: 'SELECT id, name FROM lakehouse_table ORDER BY id',
    } });
    assert.notEqual(result.isError, true, JSON.stringify(result.structuredContent));
  } finally { await mcp.close(); }
  const expected = (await database.query(`SELECT id, name FROM "${schema}".items ORDER BY id`)).rows;
  const actual = result.structuredContent.rows;
  assert.equal(actual.length, expected.length);
  assert.deepEqual(actual.map(({ id }) => id), expected.map(({ id }) => id));
  assert.deepEqual(hashes(actual), hashes(expected));
  const metadata = (await catalog.loadTableMetadata(current)).metadata;
  assert.ok(metadata.snapshots.length >= 3);
  console.log(JSON.stringify({ events: changes.length, rows: actual.length, keys: actual.map(({ id }) => id),
    hashes: hashes(actual), snapshots: metadata.snapshots.length, replayVerified: true }, null, 2));
} finally {
  for (const state of [...children]) await stop(state, 'SIGKILL');
  await server?.close();
  if (topicCreated) await admin.deleteTopics({ topics: [topic] }).catch(() => {});
  if (adminConnected) await admin.disconnect();
  if (databaseConnected) {
    try {
      await database.query('SELECT pg_drop_replication_slot(slot_name) FROM pg_replication_slots WHERE slot_name = $1', [slot]);
      await database.query(`DROP PUBLICATION IF EXISTS "${publication}"`);
      await database.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally { await database.end(); }
  }
  await rm(root, { recursive: true, force: true });
}
