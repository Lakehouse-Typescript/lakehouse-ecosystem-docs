import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createSqliteMetadataStore, DAG, LocalExecutor, task } from 'airflow-typescript';
import { HttpHook } from 'airflow-typescript-provider-http';
import { tableToIPC } from 'arrow-typescript';
import { ClickHouseEngine, MergeTreeStore, closeHttpServer, createHttpServer } from 'clickhouse-typescript';
import { Doris } from 'doris-typescript';
import { createLanceDataset, createLanceIvfFlatIndex } from 'lance-typescript';
import { NodeLanceStorage } from 'lance-typescript/node';

const root = await mkdtemp(join(tmpdir(), 'ledger-search-'));
const metadataStore = createSqliteMetadataStore(join(root, 'tasks.sqlite'));
const store = new MergeTreeStore(join(root, 'source'));
await store.open();
const engine = new ClickHouseEngine(store);
const server = createHttpServer(engine);
const warehouse = join(root, 'warehouse');
const loadLabel = 'ledger_close_1';

async function seed() {
  await engine.execute(`CREATE TABLE ledger (
    id Int64, amount Decimal(20,4), label Nullable(String),
    embedding Array(Float32), created DateTime64(6,'UTC')
  ) ENGINE=Memory`);
  await engine.execute(`INSERT INTO ledger VALUES
    (9007199254740993, 1234567890123456.7890, 'Oslo', [1,0,0], '2026-01-01 00:00:00.123456'),
    (9007199254740994, -23.0001, NULL, [0,1,0], '1969-12-31 23:59:59.999999'),
    (9007199254740995, 0.0001, 'Lima', [0,0,1], '2026-01-03 00:00:00.000000')`);
  await engine.execute(`CREATE TABLE matches (
    id Int64, amount Decimal(20,4), label Nullable(String),
    embedding Array(Float32), created DateTime64(6,'UTC'), _distance Float32
  ) ENGINE=Memory`);
  const db = await Doris.open(warehouse);
  try {
    // Duplicate keys make a second application of the same file visible.
    await db.query(`CREATE TABLE ledger (
      id BIGINT NOT NULL, amount DECIMAL(20,4), label STRING, embedding ARRAY<FLOAT>, created DATETIME(6)
    ) DUPLICATE KEY(id) DISTRIBUTED BY HASH(id) BUCKETS 1`);
  } finally {
    await db.close();
  }
}

const extract = task('extract', async ({ signal }) => {
  const http = new HttpHook({ httpConnId: 'clickhouse' });
  const file = await http.downloadFile('/', join(root, 'close.arrows'), {
    body: `SELECT * FROM ledger ORDER BY id
      SETTINGS output_format_arrow_record_batch_size=2, output_format_arrow_string_as_string=1
      FORMAT ArrowStream`,
    maxBytes: 1024 * 1024,
    signal,
  });
  assert.equal(file.contentType?.split(';')[0], 'application/vnd.apache.arrow.stream');
  return file;
});

const loads = [];
const load = task(
  'warehouse',
  async ({ xcom }) => {
    const file = xcom.pull('extract');
    const db = await Doris.open(warehouse);
    const input = createReadStream(file.path, { highWaterMark: 127 });
    try {
      const result = await db.streamLoad('ledger', input, {
        format: 'arrowstream',
        label: loadLabel,
      });
      loads.push(result.Status);
      if (result.Status === 'Success') {
        assert.equal(result.NumberLoadedRows, 3);
        assert.equal(result.NumberFilteredRows, 0);
        // The write committed, then the worker lost the acknowledgement.
        throw new Error('Simulated interruption after commit');
      }
      assert.equal(result.Status, 'Label Already Exists', result.Message);
      assert.equal(result.ExistingJobStatus, 'FINISHED');
      return result.Label;
    } finally {
      input.destroy();
      await db.close();
    }
  },
  { retries: 1, retryDelayMs: 0 },
).dependsOn(extract);

const search = task('search', async ({ xcom, signal }) => {
  const file = xcom.pull('extract');
  const storage = new NodeLanceStorage(join(root, 'vectors'));
  const dataset = await createLanceDataset(storage, await readFile(file.path), {
    vectorDimensions: { embedding: 3 },
  });
  const field = dataset.schema.find((f) => f.name === 'embedding').id;
  const indexed = await createLanceIvfFlatIndex(storage, field, { numPartitions: 1 });
  const results = await indexed.searchVector(field, [0, 1, 0], { k: 1, nprobes: 1 });
  // Return the Arrow batch, including its fixed-size vector, to the SQL engine.
  const http = new HttpHook({ httpConnId: 'clickhouse' });
  const inserted = await http.run('/', {
    query: new URLSearchParams({ query: 'INSERT INTO matches FORMAT ArrowStream' }),
    body: tableToIPC(results, 'stream'),
    signal,
  });
  await inserted.body?.cancel();
  const [match] = results.toArray();
  assert.equal(match.id, 9007199254740994n);
  assert.equal(match.amount, -230001n);
  assert.equal(match.created, -1n);
  assert.equal(match.label, null);
  assert.equal(match._distance, 0);
  return { id: String(match.id), unscaled: String(match.amount), distance: match._distance };
}).dependsOn(extract);

const report = task('reconcile', async ({ xcom }) => {
  const match = xcom.pull('search');
  assert.equal(xcom.pull('warehouse'), loadLabel);
  const db = await Doris.open(warehouse);
  try {
    const { rows } = await db.query('SELECT id, amount, label, created FROM ledger ORDER BY id');
    assert.deepEqual(
      rows.map((row) => row.id),
      [9007199254740993n, 9007199254740994n, 9007199254740995n],
    );
    assert.deepEqual(
      rows.map((row) => row.amount),
      ['1234567890123456.7890', '-23.0001', '0.0001'],
    );
    const hit = await db.query('SELECT amount, label, created FROM ledger WHERE id = ?', [BigInt(match.id)]);
    assert.equal(hit.rows.length, 1);
    const [row] = hit.rows;
    assert.equal(row.label, null);
    assert.equal(row.created, '1969-12-31 23:59:59.999999');
    assert.equal(row.amount.replace('.', ''), match.unscaled);
    return { rows: rows.length, id: match.id, amount: row.amount, distance: match.distance };
  } finally {
    await db.close();
  }
}).dependsOn(load, search);

try {
  await seed();
  const requests = [];
  server.on('request', (request) => requests.push(request.url));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  await metadataStore.createConnection({
    connectionId: 'clickhouse',
    connType: 'http',
    host: '127.0.0.1',
    port: server.address().port,
  });
  const dag = new DAG({ dagId: 'ledger_close', tasks: [extract, load, search, report] });
  const result = await new LocalExecutor({ metadataStore, maxConcurrency: 2 }).run(dag);
  assert.equal(result.dagRun.state, 'success', JSON.stringify(result.taskInstances));
  assert.equal(requests.filter((url) => url === '/').length, 1);
  assert.equal(requests.length, 2);
  const returned = await engine.execute('SELECT * FROM matches');
  assert.deepEqual(returned.rows, [
    {
      id: 9007199254740994n,
      amount: -230001n,
      label: null,
      embedding: [0, 1, 0],
      created: '1969-12-31 23:59:59.999999',
      _distance: 0,
    },
  ]);
  assert.deepEqual(loads, ['Success', 'Label Already Exists']);
  const summary = result.taskInstances.find((t) => t.taskId === 'reconcile').result;
  console.log('ClickHouse exported one two-batch stream and received the nearest match.');
  console.log('Doris attempts', loads);
  console.log('Lance match verified in SQL', summary);
} finally {
  await closeHttpServer(server);
  await metadataStore.close();
  await rm(root, { recursive: true, force: true });
}
