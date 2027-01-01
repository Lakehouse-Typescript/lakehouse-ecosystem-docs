import assert from 'node:assert/strict';
import { namedRows as icebergRows, type NamedRowOf } from 'iceberg-sql';
import { namedRows as sparkRows } from 'spark-sql';
import { fromQueryResult as pandas, type QueryResult } from 'pandas-typescript';
import { fromQueryResult as daft, fromQueryStream } from 'daft-typescript';

function expectType<T>(_value: T) {}

const columns = [{ name: 'id' }, { name: 'note' }] as const;
type Cells = readonly [bigint, string | null];
const result: QueryResult<Cells, typeof columns> = {
  columns, rows: [[9007199254740993n, 'tea'], [2n, null]],
};
const expected: NamedRowOf<typeof result>[] = [
  { id: 9007199254740993n, note: 'tea' },
  { id: 2n, note: null },
];

for (const source of [icebergRows(result), sparkRows(result)]) {
  const collected: { id: bigint; note: string | null }[] = [];
  for await (const row of source) {
    // @ts-expect-error The identifier comes from the bigint slot.
    expectType<string>(row.id);
    collected.push(row);
  }
  assert.deepEqual(collected, expected);
}

const frame = pandas(result);
const id: bigint | null = frame.row(0).id;
assert.equal(id, expected[0]?.id);
assert.deepEqual(frame.toRecords(), expected);
assert.deepEqual(await daft(result).collect(), expected);

async function* cursor() {
  yield* result.rows;
}
const streamed = fromQueryStream(() => ({ columns, rows: cursor() }));
const records: typeof expected = await streamed.collect();
assert.deepEqual(records, expected);

const extra: 'note'[] = [];
const selected = frame.select([...extra, 'id']).row(0);
const key: bigint | null = selected.id;
// @ts-expect-error The dynamic list may omit note.
expectType<string | null>(selected.note);
assert.deepEqual([key, selected.note], [9007199254740993n, undefined]);
const subset = await streamed.select('id', ...extra).collect();
const keys: { id: bigint }[] = subset;
// @ts-expect-error A runtime list cannot guarantee the complete record.
expectType<typeof expected>(subset);
assert.deepEqual(keys, [{ id: 9007199254740993n }, { id: 2n }]);
console.log('PASS SQL and dataframe adapters preserve typed columns, nulls and dynamic selections');
