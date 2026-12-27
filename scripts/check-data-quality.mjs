import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeCsv } from 'luovell-typescript';
import { init } from 'ray-typescript';
import { readCsv } from 'ray-typescript/data';
import { Optima } from 'optima-typescript';
import { Dataset, HistogramBinned } from 'deequ-typescript';

const records = [
  { id: 9007199254740993n, amount: -1e308, notes: 'first, "large"\namount' },
  { id: 9007199254740994n, amount: -0.1, notes: 'unrelated' },
  { id: 9007199254740995n, amount: 0, notes: 'zero' },
  { id: 9007199254740996n, amount: 1e308, notes: '' },
];

const directory = await mkdtemp(join(tmpdir(), 'quality-'));
let ray, db;
try {
  const csv = join(directory, 'events.csv');
  await writeFile(csv, await writeCsv(records, { bom: true }));
  ray = await init({ numCpus: 1, modules: {} });
  const parsed = await readCsv(ray, csv).takeAll();
  const rows = parsed.map(({ id, amount, notes }) => ({ id: BigInt(id), amount: Number(amount), notes }));
  assert.deepEqual(rows, records);

  db = new Optima({ partitionSize: 1 }).register('events', rows);
  const selected = db.scan('events', {
    column: 'id', op: 'in', values: [records[3].id, records[2].id, records[0].id, records[0].id],
  });
  assert.deepEqual(selected.rows, [records[0], records[2], records[3]]);
  assert.equal(selected.profile.partitionsScanned, 3);

  const data = Dataset.fromRows(selected.rows.map(({ amount }) => ({ amount })), { schema: 'amount DOUBLE' });
  const histogram = (await new HistogramBinned('amount', { binCount: 2 }).calculate(data)).get();
  assert.deepEqual(histogram.bins.map(b => [b.binStart, b.binEnd, b.frequency]), [[-1e308, 0, 1], [0, 1e308, 2]]);
  console.log('PASS Luovell, Ray, Optima and Deequ preserve large IDs, multiline text and histogram counts');
} finally {
  await Promise.all([db?.close(), ray?.close(), rm(directory, { recursive: true, force: true })]);
}
