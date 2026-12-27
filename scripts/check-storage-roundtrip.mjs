import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openIPCFileAsync, tableFromArrays, tableToIPC } from 'arrow-typescript';
import { streamAvro, writeAvro } from 'avro-type';
import { Path, RawLocalFileSystem } from 'hadoop-typescript/common/fs';
import { defineSchema, optional, required } from 'iceberg-typescript';
import { localFileIO, openRangeSource } from 'iceberg-typescript/storage';
import { bindTable, LocalTable } from 'iceberg-typescript/table';
import { streamParquet, writeParquet } from 'parquet-typescript';
import { FileObjectStore, objectBody, openRangeSource as openObject } from 's3-typescript';

const expected = [{ id: 9007199254740993n, note: null }, { id: 9007199254740994n, note: 'paid' }];
const sql = `SELECT CAST(9007199254740993 AS BIGINT) AS id, CAST(NULL AS STRING) AS note
  UNION ALL SELECT CAST(9007199254740994 AS BIGINT), 'paid' ORDER BY id`;
const columns = [{ name: 'id', type: 'long', required: true }, { name: 'note', type: 'string' }];
const fs = new RawLocalFileSystem();
const store = await FileObjectStore.open({ directory: join(process.cwd(), 'objects') });
const bucket = 'orders';
const owner = 'writer';

async function throughStorage(key, bytes, read, rows) {
  const location = join(process.cwd(), key);
  await writeFile(location, bytes);
  const file = await openRangeSource(localFileIO, location);
  const decoded = await read(file);
  assert.deepEqual(decoded, rows);

  const input = await fs.open(new Path(location));
  try {
    input.seek(1);
    assert.deepEqual(await read(input.asRangeSource()), rows);
    assert.equal(input.getPosBigInt(), 1n);
  } finally {
    await input.close();
  }

  await store.putObject({ bucket, key, owner }, objectBody(bytes));
  const snapshot = await openObject(store, { bucket, key });
  try {
    await store.putObject({ bucket, key, owner }, objectBody('new version'));
    assert.deepEqual(await read(snapshot), rows);
  } finally {
    await snapshot.close();
  }
  return decoded;
}

try {
  await store.createBucket({ name: bucket, owner });
  const ids = expected.map(row => row.id);
  const arrow = tableToIPC(tableFromArrays({ id: BigInt64Array.from(ids) }), 'file');
  await throughStorage('ids.arrow', arrow, async input => {
    const file = await openIPCFileAsync(input);
    return (await file.readBatch(0)).toArray().map(row => row.id);
  }, ids);
  await throughStorage('ids.avro', writeAvro('long', ids),
    source => Array.fromAsync(streamAvro(source)), ids);

  const schema = defineSchema([required('id', 'long'), optional('note', 'string')]);
  for (const name of ['iceberg-sql', 'spark-sql']) {
    const { SqlSession, namedRows } = await import(name);
    const result = await new SqlSession().streamBatches(sql, { batchSize: 1 });
    const rows = await Array.fromAsync(namedRows(result));
    assert.deepEqual(rows, expected);
    const decoded = await throughStorage(name + '.parquet', writeParquet(columns, rows),
      input => Array.fromAsync(streamParquet(input)), expected);
    const local = await LocalTable.create(join(process.cwd(), name), schema);
    const table = await bindTable(local, schema).append(decoded);
    assert.deepEqual(await Array.fromAsync(table.scan(), ({ id, note }) => ({ id, note })), expected);
    console.log('PASS', name, 'named batches through Parquet, three storage sources and Iceberg');
  }
} finally {
  await Promise.all([fs.close(), store.close()]);
}
