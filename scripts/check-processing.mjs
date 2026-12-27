import assert from 'node:assert/strict';
import { Pipeline as Beam } from 'beam-typescript';
import { CamelContext } from 'camel-typescript';
import { FeatureStore } from 'chronon-typescript';
import { ingestRows } from 'chronon-typescript/integrations';
import { col, fromSource } from 'daft-typescript';
import { Pipeline as Lakeflow, fromRows } from 'lakeflow-typescript';

const input = [
  { id: 9007199254740993n, ts: 1000, customer: 'ada', amount: 5, note: null },
  { id: 9007199254740994n, ts: 2000, customer: 'ada', amount: 3, note: 'München' },
  { id: 9007199254740995n, ts: 2000, customer: 'ada', amount: -1, note: null },
];
const flow = new Lakeflow('sales');
const orders = flow.connect('orders', fromRows(input));
await flow.run();

const payments = new Beam()
  .from(() => flow.rows(orders, { batchSize: 1 }))
  .map(row => ({ ...row, amount: row.amount * 2 }));
const positive = fromSource(() => payments).filter(col('amount').gt(0));
const delivered = [];
const camel = new CamelContext();
camel.from('direct:payments').split(
  exchange => exchange.body,
  route => route.process(exchange => { delivered.push(exchange.body); }),
  { streaming: true, stopOnException: true },
);
await camel.start();
try {
  await camel.sendBody('direct:payments', positive);
} finally {
  await camel.stop();
}
assert.deepEqual(delivered, [{ ...input[0], amount: 10 }, { ...input[1], amount: 6 }]);

const store = new FeatureStore({
  groupBys: [{
    name: 'orders',
    keys: ['customer'],
    sources: [{ table: 'payments', eventId: ['id'] }],
    accuracy: 'temporal',
    windowMode: 'sliding',
    aggregations: [{ operation: 'sum', inputColumn: 'amount', windows: ['1h'] }],
  }],
  joins: [{ name: 'score', joinParts: [{ groupBy: 'orders' }] }],
});
const ingest = () => ingestRows(store, 'payments', positive, { batchSize: 1 });
assert.deepEqual(await ingest(), { accepted: 2, duplicates: 0 });
assert.deepEqual(await ingest(), { accepted: 0, duplicates: 2 });
const spend = at => store.fetchJoin('score', { customer: 'ada' }, at).orders_amount_sum_1h;
assert.equal(spend(2000), 10);
assert.equal(spend(2001), 16);
console.log('PASS Lakeflow, Beam, Daft, Camel and Chronon row streaming and replay');
