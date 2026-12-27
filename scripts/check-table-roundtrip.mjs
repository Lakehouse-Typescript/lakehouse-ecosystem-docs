import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTable, s } from 'delta-typescript';
import { LocalTable } from 'iceberg-typescript/table';
import { SparkSession } from 'spark-typescript/sql';
import { syncDeltaToIceberg } from 'xtable-typescript';

const directory = await mkdtemp(join(tmpdir(), 'table-roundtrip-'));
const path = join(directory, 'orders');
const spark = new SparkSession();
try {
  let table = await createTable(path, s.struct({ id: s.long(), note: s.string().nullable() }));
  const expected = [];
  for (const row of [{ id: 1n, note: null }, { id: 9007199254740993n, note: 'paid' }]) {
    table = await table.append([row]);
    expected.push([row.id, row.note]);
    const rows = await spark.read.delta(path).select('id', 'note').orderBy('id').collect();
    assert.deepEqual(rows, expected);

    await syncDeltaToIceberg(path);
    const mirror = await LocalTable.open(join(path, '_iceberg'));
    const mirrored = [];
    for await (const { id, note } of mirror.scan()) mirrored.push([id, note]);
    mirrored.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    assert.deepEqual(mirrored, expected);
  }
  assert.equal((await syncDeltaToIceberg(path)).status, 'up-to-date');
} finally {
  try {
    await spark.stop();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
