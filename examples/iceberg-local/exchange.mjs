import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { defineSchema, optional, required } from 'iceberg-typescript';
import { LocalTable } from 'iceberg-typescript/table';

if (!process.argv[2]) throw new Error('Pass the path to the iceberg-csharp checkout');
const cwd = resolve(process.argv[2]);
const run = (args, env = {}) => execFileSync('dotnet', args, {
  cwd, encoding: 'utf8', env: { ...process.env, ...env },
});
const root = await mkdtemp(join(tmpdir(), 'iceberg-exchange-'));
const history = [[1, 2, 3], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], [2, 4, 6], [2, 4, 6, 7, 9], [2, 4, 6, 9]];

async function readCSharp(format) {
  const output = join(root, format);
  run(['test', '--no-build', 'tests/Iceberg.Integration.Tests', '--filter', 'FullyQualifiedName~InteropExport'], {
    ICEBERG_INTEROP_OUT: output, ICEBERG_INTEROP_FORMAT: format,
  });
  // Snapshot IDs are JSON integers that can exceed the exact range of a JS number.
  const expected = JSON.parse(await readFile(join(output, 'expected.json'), 'utf8'),
    (key, value, context) => key === 'id' && typeof value === 'number' ? BigInt(context.source) : value);
  for (const version of [1, 2, 3]) {
    const { metadata, snapshots, rows } = expected['v' + version];
    const table = await LocalTable.open(dirname(dirname(metadata)));
    assert.equal(snapshots.length, version === 1 ? 3 : 6);
    for (const [index, snapshot] of snapshots.entries()) {
      const records = await Array.fromAsync(table.scan({ snapshotId: snapshot.id }));
      const ids = records.map(row => Number(row.id)).sort((a, b) => a - b);
      assert.deepEqual(ids, history[index], format + ' v' + version + ' snapshot ' + index);
      for (const row of records) {
        const id = Number(row.id);
        assert.equal(row.category, id % 2 ? 'odd' : 'even');
        assert.equal(row.amount, (id * 1.25).toFixed(2));
        assert.equal(row.ts, BigInt(Date.UTC(2024, 0, id)) * 1000n);
      }
    }
    const current = await Array.fromAsync(table.scan());
    assert.deepEqual(current.map(row => Number(row.id)).sort((a, b) => a - b), rows);
    assert.ok(current.every(row => row.note === null));
  }
}

async function writeTypeScript(format, formatVersion) {
  const directory = join(root, 'orders-' + format + formatVersion);
  const schema = defineSchema([
    required('id', 'long'), optional('kind', 'string'), optional('amount', 'decimal(38,9)'),
    optional('ts', 'timestamptz'), optional('wall', 'timestamp'),
  ]);
  const table = await LocalTable.create(directory, schema, { formatVersion });
  const amount = '-12345678901234567890123456789.123456789';
  // This instant is outside the final fractional second where Java ORC loses precision.
  const instant = '1969-12-31T23:59:58.999999';
  const wall = '1970-01-01T00:00:00.000123';
  await table.append([
    { id: 9007199254740992n, kind: null, amount, ts: instant + 'Z', wall },
    { id: 9007199254740993n, kind: '東京', amount: null, ts: null, wall: null },
  ], { format });
  const lines = run(['src/Iceberg.Cli/bin/Debug/net10.0/iceberg-cs.dll', 'read', directory]).trim().split(/\r?\n/);
  assert.equal(lines.shift(), 'id | kind | amount | ts | wall');
  assert.equal(lines.pop(), '(2 row(s))');
  assert.deepEqual(lines.sort(), [
    `9007199254740992 | null | ${amount} | ${instant}+00:00 | ${wall}`,
    '9007199254740993 | 東京 | null | null | null',
  ]);
}

try {
  run(['build', 'Iceberg.slnx', '--verbosity', 'quiet']);
  for (const format of ['avro', 'parquet', 'orc']) {
    await readCSharp(format);
    for (const version of [1, 2, 3]) await writeTypeScript(format, version);
    console.log(format + ' passed both directions for Iceberg v1, v2 and v3.');
  }
} finally {
  await rm(root, { force: true, recursive: true });
}
