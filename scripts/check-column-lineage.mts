import assert from 'node:assert/strict';
import { datasetFieldNode, Marquez, MarquezClient } from 'marquez-typescript';
import { PgliteDatabase } from 'marquez-typescript/pglite';
import {
  createJobEvent, createRunEvent, createRunId, HttpTransport, OpenLineageClient, withStandardFacetMetadata,
} from 'openlineage';
import { lineage } from 'sqlglot-typescript';

const namespace = 'shop';
const producer = 'https://example.org/jobs';
const columns = lineage(null, 'INSERT INTO sales (account, revenue) SELECT id, SUM(net) FROM daily GROUP BY id', {
  sources: { daily: 'CREATE VIEW daily (id, net) AS SELECT user_id, price * quantity FROM orders' },
});
assert.deepEqual([...columns.keys()], ['account', 'revenue']);
const fields = Object.fromEntries([...columns].map(([output, node]) => {
  const inputFields = [];
  for (const { table, column } of node.walk()) {
    if (table && column) inputFields.push({ namespace, name: table, field: column });
  }
  return [output, { inputFields }];
}));
const columnLineage = withStandardFacetMetadata('dataset', 'columnLineage', { fields }, producer);
function schema(names: string[]) {
  const fields = names.map(name => ({ name, type: 'BIGINT' }));
  return withStandardFacetMetadata('dataset', 'schema', { fields }, producer);
}
const run = { runId: createRunId() };
const base = {
  producer, run, job: { namespace, name: 'daily_sales' },
  inputs: [{ namespace, name: 'orders', facets: { schema: schema(['user_id', 'price', 'quantity']) } }],
  outputs: [{ namespace, name: 'sales', facets: { schema: schema([...columns.keys()]), columnLineage } }],
};

const app = await Marquez.create({ database: await PgliteDatabase.open() });
try {
  const transport = new HttpTransport({
    url: 'http://marquez.test',
    fetch: (url, init) => app.fetch(new Request(url, init)),
    maxConcurrentRequests: 1,
    timeoutMs: 30_000,
  });
  const writer = new OpenLineageClient({ transport });
  const batch = [
    createRunEvent({ ...base, eventType: 'START', eventTime: '2026-01-01T00:00:00Z' }),
    createRunEvent({ ...base, eventType: 'COMPLETE', eventTime: '2026-01-01T00:00:05Z' }),
  ];
  // The job occupies the only request slot while the producer reuses its batch buffer.
  const job = writer.emit(createJobEvent({ producer, job: base.job, eventTime: '2025-12-31T23:59:00Z' }));
  const delivery = writer.emitBatch(batch);
  batch.length = 0;
  const [, report] = await Promise.all([job, delivery]);
  assert.equal(report?.status, 'success');
  assert.equal(report.summary.successful, 2);
  const reader = new MarquezClient({ fetch: app.fetch });
  const stored = await reader.getRun(run.runId);
  assert.equal(stored.state, 'COMPLETED');
  assert.equal(stored.durationMs, 5000);
  for (const [name, inputs] of [['account', ['user_id']], ['revenue', ['price', 'quantity']]] as const) {
    const output = datasetFieldNode(namespace, 'sales', name);
    const { graph } = await reader.getColumnLineage(output);
    assert.deepEqual(graph.map(node => node.id).sort(),
      [output, ...inputs.map(field => datasetFieldNode(namespace, 'orders', field))].sort());
  }
  console.log('PASS SQLGlot, OpenLineage and Marquez traced both sales columns back to orders');
} finally {
  await app.close();
}
