import assert from 'node:assert/strict';
import { Table, tableToIPC } from 'arrow-typescript';
import { SessionContext } from 'datafusion-typescript';
import { HllSketch, UpdateThetaSketch } from 'datasketches';
import { Check, VerificationSuite, fromArrow as datasetFromArrow } from 'deequ-typescript';
import {
  compileNamedTableQuery, encodePlan, fieldReference, i32Type, i64Type, namedStruct,
  namedTableRead, planFromRoots, planToSql, projectNamed, sort, sortField, stringType,
} from 'substrait';
import { fromArrow, toArrow } from 'velox-typescript/arrow';
import { fromSubstrait } from 'velox-typescript/substrait';
import { recoverOrders } from '../evolving-orders/broker.mjs';

// Use the exact batches returned by Delta after the broker restarted.
const { batches, rows, next } = await recoverOrders();
assert.deepEqual(batches.map(batch => batch.numRows), [2, 1]);
const audit = new Table(batches[0].schema, batches);
const input = namedTableRead(['audit'], namedStruct([
  { name: 'offset', type: i64Type() },
  { name: 'schemaId', type: i32Type() },
  { name: 'id', type: stringType() },
  { name: 'currency', type: stringType() },
]));
const chronological = sort(input, [sortField(fieldReference(0), 'ascending-null-last')]);
const wire = encodePlan(planFromRoots([projectNamed(chronological, [
  { name: 'position', expression: fieldReference(0) },
  { name: 'id', expression: fieldReference(2) },
  { name: 'currency', expression: fieldReference(3) },
])]));

const report = await toArrow(fromSubstrait(compileNamedTableQuery(wire), path => {
  assert.deepEqual(path, ['audit']);
  return fromArrow(audit);
}));
const events = report.toArray();
const fusion = new SessionContext();
try {
  fusion.register('audit', await fusion.fromArrow(tableToIPC(audit, 'stream')));
  const sqlRows = await fusion.sql(planToSql(wire)).toRows({ integers: 'bigint' });
  assert.deepEqual(sqlRows, events);
} finally {
  await fusion.close();
}

// A tombstone consumed position 2. The malformed frame remains at position 4.
assert.equal(next, 4n);
assert.deepEqual(events.map(event => event.position), [0n, 1n, 3n]);
const current = new Map(events.map(({ id, currency }) => [id, currency]));
assert.deepEqual(current, new Map(rows.map(({ id, currency }) => [id, currency])));
const checks = await new VerificationSuite()
  .onData(datasetFromArrow(report))
  .addCheck(new Check('error', 'audit').hasSize(n => n === 3).isUnique('position').isComplete('currency'))
  .run();
assert.equal(checks.status, 'success');
const hll = new HllSketch();
const theta = new UpdateThetaSketch();
for (const batch of report.batches) {
  const offsets = batch.getChild('position');
  hll.updateInt64s(offsets);
  theta.updateInt64s(offsets);
}
assert.equal(Math.round(hll.getEstimate()), events.length);
assert.equal(theta.getEstimate(), events.length);
console.table(events);
console.log('Recovered Delta events match Cassandra. Both query engines and all quality checks agree.');
