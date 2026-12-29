import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { CreateBucketCommand, PutBucketVersioningCommand, S3Client } from '@aws-sdk/client-s3';
import { createSqliteMetadataStore, DAG, LocalExecutor, task } from 'airflow-typescript';
import { S3Hook } from 'airflow-typescript-provider-s3';
import { decimal, field, list, schema, timestamp } from 'arrow-typescript';
import { fromSource } from 'daft-typescript';
import { Doris } from 'doris-typescript';
import { createLanceDataset, createLanceIvfFlatIndex, LanceDataset, LanceError } from 'lance-typescript';
import { NodeLanceStorage } from 'lance-typescript/node';
import { fromS3Client } from 'opendal-typescript/s3';
import { createS3Server, FileObjectStore } from 's3-typescript';

const columns = schema([
  field('id', 'int64', false),
  field('fee', decimal(20, 4), false),
  field('city', 'utf8', true),
  field('embedding', list('float32', false), false),
  field('sent', timestamp('us', 'UTC'), false),
]);

function shipments(first) {
  return fromSource(
    async function* () {
      const places = ['Zürich', 'Accra', null, 'Lima', 'Seoul'];
      for (const [i, city] of places.entries()) {
        yield {
          id: first + BigInt(i),
          fee: i === 2 ? -230001n : 12345678901234567890n,
          city,
          embedding: [i - 2, 1, 0],
          sent: BigInt(i - 3),
        };
      }
    },
    columns.fields.map((column) => column.name),
  );
}

const root = await mkdtemp(join(tmpdir(), 'shipments-'));
const metadataStore = createSqliteMetadataStore(join(root, 'tasks.sqlite'));
const bucket = 'daily-shipments';
const key = 'exports/latest.arrows';
const type = 'application/vnd.apache.arrow.stream';
const credentials = { accessKeyId: 'LOCALDATA', secretAccessKey: randomUUID() };
const region = 'us-east-1';
const store = await FileObjectStore.open({ directory: join(root, 'objects') });
const server = createS3Server({
  store,
  region,
  resolveCredential: (id) => (id === credentials.accessKeyId ? credentials : undefined),
  authorize: () => true,
});
const warehouse = await Doris.open(join(root, 'warehouse'));
const password = randomUUID();
const firstId = 9007199254740993n;

// Each worker uses its own Airflow connection. Only the receipt travels through XCom.
async function withStorage(run) {
  const hook = new S3Hook({ bucketName: bucket });
  try {
    const op = fromS3Client(await hook.getConnection(), { bucket });
    try {
      return await run(op);
    } finally {
      await op.close();
    }
  } finally {
    await hook.close();
  }
}

async function prepare() {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const endpoint = 'http://127.0.0.1:' + server.address().port;
  const client = new S3Client({ region, endpoint, credentials, forcePathStyle: true });
  try {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
    await client.send(
      new PutBucketVersioningCommand({
        Bucket: bucket,
        VersioningConfiguration: { Status: 'Enabled' },
      }),
    );
  } finally {
    client.destroy();
  }
  await metadataStore.createConnection({
    connectionId: 'aws_default',
    connType: 'aws',
    login: credentials.accessKeyId,
    password: credentials.secretAccessKey,
    extra: {
      region_name: region,
      endpoint_url: endpoint,
      config_kwargs: { s3: { addressing_style: 'path' } },
    },
  });
  await warehouse.query(`CREATE TABLE shipments (
    id BIGINT NOT NULL, fee DECIMAL(20,4), city STRING, embedding ARRAY<FLOAT>, sent DATETIME(6)
  ) DUPLICATE KEY(id) DISTRIBUTED BY HASH(id) BUCKETS 1`);
  const target = await warehouse.listen({ host: '127.0.0.1', password });
  return 'http://127.0.0.1:' + target.http.port + '/api/test/shipments/_stream_load';
}

const publish = task('publish', ({ signal }) =>
  withStorage(async (op) => {
    const stream = shipments(firstId).toArrowStream({ schema: columns, batchSize: 2, signal });
    const metadata = await op.writeStream(key, stream, { contentType: type, signal });
    const receipt = op.snapshot(key, metadata);
    assert.ok(receipt.version);
    assert.ok(JSON.stringify(receipt).length < 512);
    return receipt;
  }),
);

// A later shipment run replaces the key before either consumer starts.
const replace = task('replace', ({ signal, xcom }) =>
  withStorage(async (op) => {
    const next = shipments(42n).toArrowStream({ schema: columns, batchSize: 2, signal });
    const written = await op.writeStream(key, next, { contentType: type, signal });
    assert.notEqual(written.version, xcom.pull('publish').version);
    return written.version;
  }),
).dependsOn(publish);

// Both stores use a stable name for this exact publication, including its bucket and object key.
function exportId({ store, path, version, etag }) {
  return createHash('sha256')
    .update(JSON.stringify([store, path, version, etag]))
    .digest('hex');
}

const searchAttempts = [];
const search = task(
  'search',
  ({ signal, xcom }) =>
    withStorage(async (op) => {
      const receipt = xcom.pull('publish');
      const storage = new NodeLanceStorage(join(root, 'vectors', exportId(receipt)));
      let dataset;
      try {
        dataset = await LanceDataset.open(storage);
      } catch (error) {
        if (!(error instanceof LanceError) || error.lanceCode !== 'NOT_FOUND') throw error;
        dataset = await createLanceDataset(storage, op.openSnapshot(receipt, { signal }), {
          vectorDimensions: { embedding: 3 },
          signal,
        });
      }
      assert.equal(await dataset.countRows(), 5n);
      const fieldId = dataset.schema.find((column) => column.name === 'embedding').id;
      if (dataset.indices.length === 0) {
        const indexed = await createLanceIvfFlatIndex(storage, fieldId, { numPartitions: 1 });
        searchAttempts.push(String(indexed.version));
        throw new Error('Simulated interruption after index publication');
      }
      searchAttempts.push(String(dataset.version));
      assert.equal(dataset.indices.length, 1);
      const hits = await dataset.searchVector(fieldId, [0, 1, 0], { k: 1, nprobes: 1 });
      const [match] = hits.toArray();
      assert.deepEqual(match, {
        id: firstId + 2n,
        fee: -230001n,
        city: null,
        embedding: [0, 1, 0],
        sent: -1n,
        _distance: 0,
      });
      return { id: String(match.id), distance: match._distance };
    }),
  { retries: 1, retryDelayMs: 0 },
).dependsOn(replace);

try {
  const endpoint = await prepare();
  const attempts = [];
  const load = task(
    'load',
    ({ signal, xcom }) =>
      withStorage(async (op) => {
        const receipt = xcom.pull('publish');
        const response = await fetch(endpoint, {
          method: 'PUT',
          duplex: 'half',
          signal,
          headers: {
            authorization: 'Basic ' + Buffer.from('root:' + password).toString('base64'),
            'content-type': type,
            label: 'close_' + exportId(receipt),
          },
          body: op.openSnapshot(receipt, { signal }),
        });
        if (!response.ok) throw new Error(await response.text());
        const result = await response.json();
        attempts.push(result.Status);
        if (result.Status === 'Success') {
          assert.equal(result.NumberLoadedRows, 5);
          throw new Error('Simulated acknowledgement loss after commit');
        }
        assert.equal(result.Status, 'Label Already Exists', result.Message);
        assert.equal(result.ExistingJobStatus, 'FINISHED');
        return result.Label;
      }),
    { retries: 1, retryDelayMs: 0 },
  ).dependsOn(replace);

  const dag = new DAG({ dagId: 'shipment_close', tasks: [publish, replace, load, search] });
  const execution = await new LocalExecutor({ metadataStore, maxConcurrency: 2 }).run(dag);
  assert.equal(execution.dagRun.state, 'success', JSON.stringify(execution.taskInstances));
  assert.deepEqual(attempts, ['Success', 'Label Already Exists']);
  assert.deepEqual(searchAttempts, ['2', '2']);
  const match = execution.taskInstances.find((task) => task.taskId === 'search').result;
  const result = await warehouse.query('SELECT id, fee, city, sent FROM shipments ORDER BY id');
  assert.deepEqual(
    result.rows.map((row) => row.id),
    Array.from({ length: 5 }, (_, i) => firstId + BigInt(i)),
  );
  assert.equal(result.rows[0].city, 'Zürich');
  assert.equal(result.rows[0].fee, '1234567890123456.7890');
  const [row] = result.rows.filter((value) => value.id === BigInt(match.id));
  assert.equal(row.fee, '-23.0001');
  assert.equal(row.city, null);
  assert.equal(row.sent, '1969-12-31 23:59:59.999999');
  console.log('Daft wrote three batches. Both readers used the original S3 version after replacement.');
  console.log('Doris attempts', attempts);
  console.log('Lance reopened the index at version 2 and reused it on retry.');
  console.log('Verified in Lance and Doris', { ...match, rows: result.rows.length, fee: row.fee });
} finally {
  await warehouse.close();
  await metadataStore.close();
  await new Promise((resolve) => server.close(resolve));
  await store.close();
  await rm(root, { recursive: true, force: true });
}
