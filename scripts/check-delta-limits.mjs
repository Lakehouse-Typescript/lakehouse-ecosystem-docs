import assert from 'node:assert/strict';
import { mkdtemp, open, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTable, deltaParquetReadLimits, isDeltaReadLimitError, openTable, s } from 'delta-typescript';
import { isParquetReadLimitError } from 'parquet-typescript';

const dir = await mkdtemp(join(tmpdir(), 'delta-footer-'));
try {
  const table = await createTable(dir, s.struct({ id: s.integer() }));
  const withData = await table.append([{ id: 1 }]);
  assert.deepEqual(await withData.read(), [{ id: 1 }]);

  // A sparse file exercises the footer guard before the reader allocates the payload.
  const folder = join(dir, '_delta_log');
  const log = join(folder, (await readdir(folder)).filter(f => f.endsWith('.json')).sort().at(-1));
  const actions = (await readFile(log, 'utf8')).trim().split('\n').map(line => JSON.parse(line));
  const { add } = actions.find(action => action.add);
  const length = deltaParquetReadLimits.parquetFooterBytes + 1;
  add.size = length + 12;
  const data = await open(join(dir, add.path), 'r+');
  try {
    await data.truncate(add.size);
    const trailer = Buffer.alloc(8);
    trailer.writeUInt32LE(length);
    trailer.write('PAR1', 4);
    await data.write(trailer, 0, trailer.length, add.size - trailer.length);
  } finally {
    await data.close();
  }
  await writeFile(log, actions.map(action => JSON.stringify(action)).join('\n') + '\n');

  const reopened = await openTable(dir);
  await assert.rejects(reopened.read(), error => {
    assert.ok(isDeltaReadLimitError(error, 'Parquet footer'));
    assert.ok(isParquetReadLimitError(error.cause, 'Parquet footer'));
    assert.equal(error.limitName, 'parquetFooterBytes');
    assert.equal(error.limitName, error.cause.limitName);
    assert.equal(error.limit, length - 1);
    assert.equal(error.actual, length);
    assert.equal(error.unit, 'bytes');
    assert.equal(error.deltaCode, 'CORRUPT_DATA');
    return true;
  });
  console.log('PASS Delta preserves the Parquet footer limit and its original cause');
} finally {
  await rm(dir, { recursive: true, force: true });
}
