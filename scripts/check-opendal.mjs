import assert from 'node:assert/strict';
import { Operator } from 'opendal-typescript';
import { writeParquet, streamParquet } from 'parquet-typescript';

const packages = new Set(process.argv.slice(2));
const rows = [{ id: 9007199254740993n, note: null }, { id: 9007199254740994n, note: 'paid' }];
const ids = rows.map(row => row.id);
const store = new Operator('memory');
try {
  const columns = [{ name: 'id', type: 'long', required: true }, { name: 'note', type: 'string' }];
  await store.write('orders.parquet', writeParquet(columns, rows));
  const source = await store.openRangeSource('orders.parquet');
  assert.deepEqual(await Array.fromAsync(streamParquet(source)), rows);
  const reason = new Error('stop reading');
  await assert.rejects(source.readRange(0, 1, AbortSignal.abort(reason)), error => error === reason);

  if (packages.has('arrow-typescript')) {
    const { openIPCFileAsync, tableFromArrays, tableToIPC } = await import('arrow-typescript');
    await store.write('ids.arrow', tableToIPC(tableFromArrays({ id: BigInt64Array.from(ids) }), 'file'));
    const file = await openIPCFileAsync(await store.openRangeSource('ids.arrow'));
    assert.deepEqual((await file.readBatch(0)).toArray().map(row => row.id), ids);
  }
  if (packages.has('avro-type')) {
    const { streamAvro, writeAvro } = await import('avro-type');
    await store.write('ids.avro', writeAvro('long', ids));
    assert.deepEqual(await Array.fromAsync(streamAvro(await store.openRangeSource('ids.avro'))), ids);
  }
  if (packages.has('beam-typescript')) {
    const { Pipeline } = await import('beam-typescript');
    const { readParquet } = await import('beam-typescript/parquet');
    const records = new Pipeline().apply(readParquet(source));
    assert.deepEqual(await Array.fromAsync(records), rows);
  }
  if (packages.has('daft-typescript')) {
    const { readParquet } = await import('daft-typescript');
    assert.deepEqual(await readParquet(source).collect(), rows);
  }
  if (packages.has('deequ-typescript')) {
    const { fromParquet } = await import('deequ-typescript');
    assert.deepEqual(await (await fromParquet(source)).toRows(), rows);
  }
  console.log('PASS OpenDAL range reads with parquet-typescript and', [...packages].join(', '));
} finally {
  await store.close();
}
