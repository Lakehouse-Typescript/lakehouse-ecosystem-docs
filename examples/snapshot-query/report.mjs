import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { tableFromArrays, tableFromIPC, tableToIPC } from 'arrow-typescript';
import { createServer, loadDatasetConfig, snapshotDataset } from 'lakehouse-mcp';
import { Operator } from 'opendal-typescript';
import { writeParquet } from 'parquet-typescript';
import { createS3Server, createStaticAuthenticator, FileObjectStore, objectBody } from 's3-typescript';
import { createSnapshotReader } from 's3-typescript/storage';

const directory = await mkdtemp(join(tmpdir(), 'snapshot-query-'));
const receipts = join(directory, 'report.json');
const bucket = 'order-reports';
const root = 'published';
const owner = 'a'.repeat(64);
const account = '111111111111';
const id = 9_007_199_254_740_993n;
const ids = [id, id + 1n, id + 2n];

async function withStorage(run) {
  const store = await FileObjectStore.open({ directory: join(directory, 'store') });
  const credentials = { accessKeyId: 'LOCALREPORT', secretAccessKey: randomUUID() };
  const region = 'us-east-1';
  const server = createS3Server({
    store, region,
    ...createStaticAuthenticator({
      accounts: [{ id: account, canonicalId: owner }],
      keys: [{ ...credentials, account }],
    }),
  });
  const reads = [];
  server.on('request', request => {
    if (request.method === 'GET') {
      const url = new URL(request.url, 'http://localhost');
      reads.push({
        path: decodeURIComponent(url.pathname),
        version: url.searchParams.get('versionId'),
        etag: request.headers['if-match'],
        range: request.headers.range,
      });
    }
  });
  let remote;
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    remote = Operator.fromUri('s3://' + bucket + '/' + root, {
      region, endpoint: 'http://127.0.0.1:' + server.address().port,
      access_key_id: credentials.accessKeyId, secret_access_key: credentials.secretAccessKey,
    });
    const local = createSnapshotReader(store, { bucket, root });
    await run({ store, local, remote, reads });
  } finally {
    await remote?.close();
    await new Promise(resolve => server.close(resolve));
    await store.close();
  }
}

async function publish({ store, local, remote }) {
  await store.createBucket({ name: bucket, owner, versioning: 'Enabled' });
  const places = (city) => writeParquet([
    { name: 'id', type: 'long', required: true }, { name: 'city', type: 'string' },
  ], ids.map((id, i) => ({ id, city: [city, null, '東京'][i] })));
  const orders = (amount) => tableToIPC(tableFromArrays({
    id: BigInt64Array.from(ids), amount: Int32Array.of(amount, 37, 20),
    notes: ['x'.repeat(2_000_000), 'priority', null],
  }), 'stream');

  // Each writer returns the revision it committed, even if another writer follows immediately.
  const path = 'places.parquet';
  const placesRef = remote.snapshot(path, await remote.write(path, places('Oslo')));
  const writeOrders = amount => store.putObject({
    bucket, owner, key: root + '/orders.arrow',
  }, objectBody(orders(amount)));
  const ordersRef = local.snapshot(await writeOrders(12));
  await writeFile(receipts, JSON.stringify({ placesRef, ordersRef }));
  const replacement = await writeOrders(99);
  assert.equal(replacement.size, ordersRef.size);
  assert.notEqual(replacement.versionId, ordersRef.version);
  await remote.write(path, places('Rome'));
}

async function query(places, orders, { placesRef, ordersRef }) {
  const config = loadDatasetConfig([
    snapshotDataset('places', 'parquet', places, [placesRef]),
    snapshotDataset('orders', 'arrow', orders, [ordersRef]),
  ], { LAKEHOUSE_MCP_MAX_WORKING_MEMORY_BYTES: '1048576' });
  const server = createServer(config);
  const client = new Client({ name: 'report', version: '1' });
  const [left, right] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(left);
    await client.connect(right);
    const result = await client.callTool({
      name: 'query_dataset',
      arguments: {
        dataset: 'orders', secondDataset: { dataset: 'places' }, output: 'arrow',
        sql: 'SELECT a.id, b.city, a.amount FROM lakehouse_table a JOIN lakehouse_second b ON a.id = b.id ORDER BY a.id',
      },
    });
    assert.ok(!result.isError, JSON.stringify(result.content));
    const { arrow } = result.structuredContent;
    return tableFromIPC(Buffer.from(arrow.data, 'base64')).toArray();
  } finally {
    await client.close();
    await server.close();
  }
}

async function replay({ local, remote, reads }) {
  const saved = JSON.parse(await readFile(receipts, 'utf8'));
  const rows = await query(local, remote, saved);
  assert.deepEqual(rows, [
    { id, city: 'Oslo', amount: 12 },
    { id: id + 1n, city: null, amount: 37 },
    { id: id + 2n, city: '東京', amount: 20 },
  ]);
  assert.ok(reads.length > 0);
  assert.equal(new Set(reads.map(read => read.range)).size, reads.length);
  let bytes = 0;
  for (const { path, version, etag, range } of reads) {
    assert.ok(path.endsWith('/' + saved.ordersRef.path));
    assert.equal(version, saved.ordersRef.version);
    assert.equal(etag, saved.ordersRef.etag);
    const [, start, end] = /^bytes=(\d+)-(\d+)$/.exec(range);
    bytes += Number(end) - Number(start) + 1;
  }
  assert.ok(bytes < 8192);
  console.log('Arrow bytes requested', bytes, 'of', saved.ordersRef.size, 'in', reads.length, 'ranges');
  assert.deepEqual(await query(remote, local, saved), rows);
  console.table(rows);
}

try {
  await withStorage(publish);
  await withStorage(replay);
} finally {
  await rm(directory, { recursive: true, force: true });
}
