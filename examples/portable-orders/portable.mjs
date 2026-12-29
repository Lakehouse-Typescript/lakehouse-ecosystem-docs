import assert from 'node:assert/strict';
import { dictionaryFromArray, field, schema, tableFromArrays, tableToIPC } from 'arrow-typescript';
import { SessionContext } from 'datafusion-typescript';
import { HllSketch, UpdateThetaSketch } from 'datasketches';
import { Check, VerificationSuite, fromArrow as datasetFromArrow } from 'deequ-typescript';
import {
  booleanType, compileNamedTableQuery, declareFunctions, encodePlan, fetch, fieldReference,
  i32Type, i64Type, literalI32, literalI64, namedStruct, namedTableRead, planFromRoots,
  planToSql, projectNamed, scalarFunction, sort, sortField, stringType,
} from 'substrait';
import { fromIPC, toArrow } from 'velox-typescript/arrow';
import { fromSubstrait } from 'velox-typescript/substrait';

const first = 1n << 53n;
const last = (1n << 63n) - 1n;
const orders = tableFromArrays({
  id: [first - 1n, first, first + 1n, first + 3n, first + 4n, last, first + 2n],
  approved: [true, true, false, true, true, true, null],
  city: dictionaryFromArray(['Rome', 'Lima', 'Bonn', 'Bonn', 'Oslo', '東京', null]),
  score: [999, 100, 200, 50, 50, null, 1000],
}, schema([
  field('id', 'int64', false), field('approved', 'bool'),
  field('city', 'utf8'), field('score', 'int32'),
]));
const ipc = tableToIPC(orders, 'file');

// Bind both predicates before projecting away the approval flag.
const input = namedStruct([
  { name: 'id', type: i64Type() },
  { name: 'approved', type: booleanType('nullable') },
  { name: 'city', type: stringType('nullable') },
  { name: 'score', type: i32Type('nullable') },
]);
const read = namedTableRead(['orders'], input, {
  filter: fieldReference(1),
  bestEffortFilter: scalarFunction(7, [fieldReference(0), literalI64(first)], booleanType()),
  projection: [2, 0, 3],
});
const ranked = sort(read, [
  sortField(fieldReference(2), 'descending-null-last'),
  sortField(fieldReference(1), 'ascending-null-first'),
]);
const page = fetch(ranked, { offset: literalI32(1), count: literalI32(3) });
const root = projectNamed(page, [
  { name: 'order_id', expression: fieldReference(1) },
  { name: 'town', expression: fieldReference(0) },
]);
const wire = encodePlan(planFromRoots([root], declareFunctions([
  { anchor: 7, urn: 'extension:io.substrait:functions_comparison', name: 'gte:i64_i64' },
])));

const plan = fromSubstrait(compileNamedTableQuery(wire), path => {
  assert.deepEqual(path, ['orders']);
  return fromIPC(ipc);
});
const result = await toArrow(plan);
assert.deepEqual(result.schema.fields.map(f => [f.name, f.type, f.nullable]), [
  ['order_id', 'int64', false], ['town', 'utf8', true],
]);
const expected = [
  { order_id: first + 3n, town: 'Bonn' },
  { order_id: first + 4n, town: 'Oslo' },
  { order_id: last, town: '東京' },
];
assert.deepEqual(result.toArray(), expected);

// Run the same serialized plan against the same IPC file in another engine.
const fusion = new SessionContext();
try {
  fusion.register('orders', await fusion.fromArrow(ipc));
  const sql = planToSql(wire);
  assert.deepEqual(await fusion.sql(sql).toRows({ integers: 'bigint' }), expected);
  console.log('Velox and DataFusion agree on the ordered page.');
  console.table(expected);
} finally {
  await fusion.close();
}

const verification = await new VerificationSuite()
  .onData(datasetFromArrow(result))
  .addCheck(new Check('error', 'orders').hasSize(n => n === 3).isUnique('order_id').isComplete('town'))
  .run();
assert.equal(verification.status, 'success');
const hll = new HllSketch({ lgConfigK: 12 });
const theta = new UpdateThetaSketch();
for (const batch of result.batches) {
  const ids = batch.getChild('order_id');
  hll.updateInt64s(ids);
  theta.updateInt64s(ids);
}
assert.equal(Math.round(hll.getEstimate()), 3);
assert.equal(theta.getEstimate(), 3);
console.log('Deequ passed. Both sketches count three distinct IDs.');
