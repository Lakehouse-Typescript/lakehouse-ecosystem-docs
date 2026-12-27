import assert from 'node:assert/strict';
import { LocalTable } from 'iceberg-typescript/table';

const directory = process.argv[2];
if (!directory) throw new Error('Pass the path to the db/events table');
const table = await LocalTable.open(directory);
const rows = [];
for await (const { id, kind } of table.scan()) rows.push([id, kind]);
rows.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
assert.deepEqual(rows, [[1n, null], [9007199254740993n, 'purchase']]);
console.log(rows);
