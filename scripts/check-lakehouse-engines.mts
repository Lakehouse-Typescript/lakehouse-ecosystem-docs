import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTable, openTable, s } from 'delta-typescript';
import { defineSchema, required } from 'iceberg-typescript';
import { RestCatalog } from 'iceberg-typescript/rest';
import { createSQLiteCatalogServer, bearerToken } from 'iceberg-catalog';
import { Enzyme } from 'enzyme-typescript';
import { Lakebranch } from 'lakebranch-typescript';
import { planMaintenance, applyMaintenance, fromOptima } from 'lakepilot-typescript';
import { Zerobus, ZerobusClient, ZerobusGrpcClient } from 'zerobus-typescript';
import { Pipeline, expect } from 'lakeflow-typescript';
import { mergeDelta } from 'lakeflow-typescript/delta';
import { mergeIceberg } from 'lakeflow-typescript/iceberg';
import { Reyden } from 'reyden-typescript';
import { Optima } from 'optima-typescript';

const root = await mkdtemp(join(tmpdir(), 'sales-workflow-'));
const token = randomUUID();
const orders = join(root, 'orders');
const namespace = ['retail'];
const stores = { namespace, name: 'stores' };
const regions = { namespace, name: 'regions' };
const connection = await createSQLiteCatalogServer({
  database: join(root, 'catalog.sqlite'), warehouse: join(root, 'warehouse'),
  authenticate: bearerToken(token), logger: () => {},
});
const { port } = await connection.listen(0, '127.0.0.1');
const resources: (() => Promise<unknown> | void)[] = [() => connection.close()];
try {
  const catalog = await RestCatalog.connect('http://127.0.0.1:' + port, { token, allowLocalFileIO: true });
  await catalog.createNamespace(namespace);
  const locations = defineSchema([required('id', 'long'), required('city', 'string')]);
  for (const id of [stores, regions]) await catalog.createTable(id, locations);
  await createTable(orders, s.struct({ id: s.long(), shop: s.long(), cents: s.long() }), { changeDataFeed: true });

  const target = { format: 'delta' as const, path: orders };
  const bus = await Zerobus.open({
    checkpoint: join(root, 'ingest.sqlite'),
    targets: { orders: target, stores: { format: 'iceberg', catalog, table: stores } },
  });
  resources.push(() => bus.close());
  const server = await bus.listen({ token, port: 0, grpcPort: 0 });
  resources.push(() => server.close());
  const http = new ZerobusClient({ url: server.url, token });
  const grpc = new ZerobusGrpcClient({ address: server.grpcAddress!, token });
  resources.push(() => grpc.close());
  await grpc.ingest('stores', [{ id: 1n, city: 'Berlin' }, { id: 2n, city: 'Oslo' }], { idempotencyKey: 'shops' });
  const first = { id: 9007199254740993n, shop: 1n, cents: 2500n };
  const second = { id: 2n, shop: 2n, cents: 1800n };
  const key = { idempotencyKey: 'sale-1' };
  const receipt = await http.ingest('orders', [first], key);
  const replay = await grpc.ingest('orders', [first], key);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.version, receipt.version);
  await grpc.ingest('orders', [second], { idempotencyKey: 'sale-2' });
  assert.equal((await (await openTable(orders)).read()).length, 2);
  console.log('PASS HTTP and gRPC retries share one receipt across transports');

  const engine = new Enzyme({ checkpoint: join(root, 'views.sqlite') })
    .registerDelta('orders', orders).registerIcebergCatalog('stores', catalog, stores);
  resources.push(() => engine.close());
  const view = engine.view('sales', `
    SELECT s.city, SUM(o.cents) AS revenue, COUNT(*) AS n
    FROM orders o JOIN stores s ON o.shop = s.id GROUP BY s.city ORDER BY s.city
  `, { policy: 'incremental' });
  const dashboard = new Reyden().registerSnapshot('sales', signal => view.snapshotProvider(signal));
  const sql = 'SELECT city, revenue, n FROM sales ORDER BY city';
  const checkpoint = join(root, 'lakeflow.sqlite');
  const output = { namespace, name: 'city_sales' };
  await catalog.createTable(output, defineSchema([
    required('city', 'string'), required('revenue', 'long'), required('n', 'long'),
  ]));
  const mirror = join(root, 'mirror');
  await createTable(mirror, s.struct({ city: s.string(), revenue: s.long(), n: s.long() }));
  async function publish(expected: number) {
    const job = new Pipeline('publish', { checkpoint });
    const keys = ['city'];
    const feed = job.connect('changes', view.changes(keys));
    await job.run();
    assert.equal(await job.deliver('iceberg', feed, async rows =>
      mergeIceberg(await catalog.loadTable(output), rows, keys)), expected);
    assert.equal(await job.deliver('delta', feed, async rows =>
      mergeDelta(await openTable(mirror), rows, keys)), expected);
    const gold = new Reyden().registerDelta('mirror', mirror).registerIcebergCatalog('published', catalog, output);
    const result = await dashboard.query(sql, { fresh: true });
    for (const source of ['mirror', 'published']) {
      assert.deepEqual((await gold.query(sql.replace('FROM sales', 'FROM ' + source))).rows, result.rows);
    }
  }
  function pipeline(reject = false) {
    const job = new Pipeline('retail', { checkpoint });
    job.incrementalView('sales', view, { expectations: [
      expect('publish', () => !reject, 'fail'),
    ] });
    return job;
  }
  assert.equal((await view.refresh()).strategy, 'full');
  const original = [['Berlin', 2500n, 1n], ['Oslo', 1800n, 1n]];
  assert.deepEqual((await dashboard.query(sql)).rows, original);
  await pipeline().run();
  await publish(2);

  const branches = new Lakebranch(join(root, 'branches'), { catalog });
  const branch = await branches.create('rename', {
    stores: { format: 'iceberg', identifier: stores },
    regions: { format: 'iceberg', identifier: regions },
  });
  const renamed = [{ id: 1n, city: 'Berlin' }, { id: 2n, city: 'Bergen' }];
  await branch.overwrite('stores', renamed);
  await branch.append('regions', renamed);
  const preview = await planMaintenance({ format: 'iceberg', identifier: stores }, { catalog, cleanup: true });
  assert.equal(preview.before.version, String((await catalog.loadTable(stores)).currentSnapshot()?.['snapshot-id']));
  assert.equal(JSON.stringify(preview).includes(token), false);
  assert.deepEqual((await dashboard.query(sql, { fresh: true })).rows, original);
  const review = await branch.check(async review => {
    assert.deepEqual(await review.read('stores'), await review.read('regions'));
  });
  assert.ok(review.ok && review.atomic);
  await branch.merge({ revision: review.revision });
  await branch.drop();
  const correction = await branches.create('correct', { orders: target });
  const guarded = await planMaintenance(target, { cleanup: true });
  assert.ok(guarded.notes.some(note => note.includes('Lakebranch')));
  assert.equal(guarded.actions.some(action => action.kind === 'vacuum'), false);
  await correction.overwrite('orders', [first, { ...second, cents: 1900n }]);
  assert.equal((await correction.changes('orders', ['id']))[0]?.type, 'update');
  await correction.merge({ revision: (await correction.check()).revision });
  await correction.drop();

  const changed = await view.refresh();
  assert.equal(changed.strategy, 'incremental');
  const newRows = [['Bergen', 1900n, 1n], ['Berlin', 2500n, 1n]];
  assert.deepEqual((await dashboard.query(sql, { fresh: true })).rows, newRows);
  await assert.rejects(pipeline(true).run(), /publish/);
  function totals(job: Pipeline) {
    return job.read('sales').map(row => Object.values(row)).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
  }
  assert.deepEqual(totals(pipeline()), original);
  const next = pipeline();
  assert.equal((await next.run()).metrics[0]!.written, 2);
  assert.deepEqual(totals(next), newRows);
  assert.equal((await pipeline().run()).metrics[0]!.written, 0);
  await publish(2);
  console.log('PASS atomic catalog merge, Delta correction, incremental join and checkpoint replay');

  const stale = await planMaintenance(target, { minFiles: 2 });
  for (const id of [3n, 4n, 5n, 6n]) {
    await http.ingest('orders', [{ id, shop: 2n, cents: 100n }], { idempotencyKey: 'sale-' + id });
  }
  await assert.rejects(applyMaintenance(stale, { action: 'compact' }), { name: 'StalePlanError' });
  const optima = new Optima({ engine: 'spark' });
  resources.push(() => optima.close());
  await optima.registerDelta('orders', orders);
  for (const id of [3n, 4n, 5n, 6n]) {
    const lookup = await optima.query('SELECT cents FROM orders WHERE id = $1', [id]);
    assert.deepEqual(lookup.rows, [{ cents: 100n }]);
  }
  const workload = fromOptima(optima, 'orders');
  assert.equal(workload.scans, 4);
  const advised = await planMaintenance(target, { minFiles: 2, workload });
  assert.deepEqual(advised.options.workload, workload);
  const plan = await planMaintenance(target, { minFiles: 2 });
  assert.ok(plan.actions.some(action => action.kind === 'compact'));
  const append = await view.refresh();
  assert.equal(append.rowsRead, 4);
  assert.equal(append.rowsWritten, 1);
  const expected = [['Bergen', 2300n, 5n], ['Berlin', 2500n, 1n]];
  assert.deepEqual((await dashboard.query(sql, { fresh: true })).rows, expected);
  await publish(1);
  const result = await applyMaintenance(plan, { action: 'compact' });
  assert.ok(result.after.files < result.before.files);
  const replayAfterMerge = await http.ingest('orders', [first], key);
  assert.ok(replayAfterMerge.duplicate);
  assert.equal(replayAfterMerge.version, receipt.version);
  assert.equal((await view.refresh()).rowsWritten, 0);
  await publish(0);
  assert.deepEqual((await dashboard.query(sql, { fresh: true })).rows, expected);
  const live = new Reyden().registerDelta('orders', orders).registerIcebergCatalog('stores', catalog, stores);
  assert.deepEqual((await live.query('SELECT s.city, SUM(o.cents), COUNT(*) FROM orders o JOIN stores s ON s.id = o.shop GROUP BY s.city ORDER BY s.city')).rows, expected);
  console.log('PASS Optima profiles and Lakepilot compaction preserved Bergen 2300 and Berlin 2500');
  for (const engine of ['spark', 'datafusion'] as const) {
    const reader = new Optima({ engine });
    try {
      await reader.registerDelta('sales', mirror);
      const report = await reader.query(sql, [], { integers: 'bigint' });
      assert.deepEqual(report.rows.map(row => [row.city, row.revenue, row.n]), expected);
      await reader.registerDelta('raw_orders', orders);
      const large = await reader.query('SELECT id FROM raw_orders WHERE shop = 1', [], { integers: 'bigint' });
      assert.deepEqual(large.rows.map(row => row.id), [first.id]);
    } finally {
      await reader.close();
    }
  }
  console.log('PASS Spark and DataFusion read the same published groups');
} finally {
  try {
    for (const close of resources.reverse()) await close();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
