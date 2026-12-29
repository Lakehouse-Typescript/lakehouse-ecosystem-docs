import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createTable } from 'delta-typescript';
import { UnityCatalog } from 'iceberg-typescript/unity-catalog';
import { bearerTokens, createUnityCatalog, localRows, UnityCatalogClient } from 'unity-catalog';
import { openMirrorPair, syncDeltaToIceberg } from 'xtable-typescript';

const warehouse = await mkdtemp(join(tmpdir(), 'published-orders-'));
const orders = join(warehouse, 'orders');
const delta = join(orders, 'delta');
const mirror = pathToFileURL(join(orders, 'iceberg')).href;
const deltaName = 'retail.sales.orders';
const icebergName = 'retail.sales.orders_iceberg';
const owner = { id: 'publisher', admin: true };
const token = randomUUID(),
  readerToken = randomUUID();
const scan = localRows(warehouse);
let mirrorId;
const app = await createUnityCatalog({
  warehouse,
  authenticate: bearerTokens({ [token]: owner, [readerToken]: { id: 'analyst' } }),
  readRows(table, signal, context) {
    // This dedicated folder contains only the mirror metadata and its source files.
    if (
      mirrorId &&
      table.table_id === mirrorId &&
      table.data_source_format === 'ICEBERG' &&
      table.storage_location === mirror
    ) {
      table = { ...table, storage_location: pathToFileURL(orders).href };
    }
    return scan(table, signal, context);
  },
});

try {
  const { port } = await app.listen();
  const endpoint = 'http://127.0.0.1:' + port;
  const reader = new UnityCatalogClient({ endpoint, token: readerToken });
  const admin = app.as(owner);
  await admin.create('catalogs', { name: 'retail' });
  await admin.create('schemas', { catalog_name: 'retail', name: 'sales' });
  const catalog = await UnityCatalog.connect({
    workspaceUrl: endpoint,
    catalog: 'retail',
    allowLocalFileIO: true,
    credentials: { authHeaders: async () => [{ key: 'Authorization', value: 'Bearer ' + token }] },
  });
  const iceberg = { catalog, table: { namespace: ['sales'], name: 'orders_iceberg' } };
  const id = 9_007_199_254_740_993n;
  const first = [
    { id, region: 'eu', cents: 1250 },
    { id: id + 1n, region: 'us', cents: 800 },
  ];
  const next = { id: id + 2n, region: 'eu', cents: 275 };
  const fields = Object.entries({ id: 'long', region: 'string', cents: 'integer' }).map(([name, type]) => ({
    name,
    type,
    nullable: false,
    metadata: {},
  }));
  const source = await createTable(delta, { type: 'struct', fields }, { rows: first });
  await admin.create('tables', {
    catalog_name: 'retail',
    schema_name: 'sales',
    name: 'orders',
    table_type: 'EXTERNAL',
    data_source_format: 'DELTA',
    storage_location: delta,
    columns: [
      { name: 'id', type_name: 'LONG' },
      { name: 'region', type_name: 'STRING' },
      { name: 'cents', type_name: 'INT' },
    ],
  });

  // Publish the metadata once, then use the catalog for every refresh.
  const firstSync = await syncDeltaToIceberg(delta, { target: new URL(mirror) });
  await catalog.registerTable(iceberg.table, firstSync.metadataLocation);
  mirrorId = (await admin.get('tables', icebergName)).table_id;
  const pin = JSON.parse(JSON.stringify((await openMirrorPair({ delta, iceberg })).pin));
  await admin.grant('catalog', 'retail', [{ principal: 'analyst', add: ['USE CATALOG'] }]);
  await admin.grant('schema', 'retail.sales', [{ principal: 'analyst', add: ['USE SCHEMA', 'SELECT'] }]);
  for (const name of [deltaName, icebergName]) {
    await admin.setPolicy(name, { filter: { column: 'region', op: 'eq', value: 'eu' }, exempt: [owner.id] });
  }
  await source.append([next]);
  assert.deepEqual((await openMirrorPair({ delta, iceberg })).pin, pin);
  await syncDeltaToIceberg(delta, { target: iceberg });

  // The publisher verifies every order, including the US sale.
  const old = await openMirrorPair({ delta, iceberg, pin });
  const latest = await openMirrorPair({ delta, iceberg });
  assert.deepEqual(old.pin, pin);
  assert.notEqual(latest.pin.icebergSnapshotId, pin.icebergSnapshotId);
  assert.notEqual(latest.pin.deltaVersion, pin.deltaVersion);
  for (const [pair, expected] of [
    [old, first],
    [latest, [...first, next]],
  ]) {
    for (const table of [pair.delta, pair.iceberg]) {
      const rows = await Array.fromAsync(table.scan());
      assert.deepEqual(
        rows.sort((a, b) => (a.id < b.id ? -1 : 1)),
        expected,
      );
    }
  }

  // Both catalog names apply the analyst's region filter to past and current reads.
  const toJson = (row) => ({ ...row, id: String(row.id) });
  for (const [name, selector] of [
    [deltaName, { delta_version: pin.deltaVersion }],
    [icebergName, { iceberg_snapshot_id: pin.icebergSnapshotId }],
  ]) {
    const historical = await reader.rows(name, selector);
    const current = await reader.rows(name);
    assert.deepEqual(historical, [toJson(first[0])]);
    assert.deepEqual(
      current.sort((a, b) => a.id.localeCompare(b.id)),
      [toJson(first[0]), toJson(next)],
    );
    const cents = (rows) => rows.reduce((sum, row) => sum + row.cents, 0);
    console.log(name, 'EU revenue in cents', { published: cents(historical), current: cents(current) });
  }
} finally {
  try {
    await app.close();
  } finally {
    await rm(warehouse, { recursive: true, force: true });
  }
}
