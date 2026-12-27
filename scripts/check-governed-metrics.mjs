import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fromSource } from 'daft-typescript';
import { createTable, s } from 'delta-typescript';
import { DuckDB } from 'duckdb-typescript';
import { executeQuery, parseModel } from 'ossie-typescript';
import { duckdbExecutor } from 'ossie-typescript/duckdb';
import { fromQueryResult } from 'pandas-typescript';
import { bearerTokens, createUnityCatalog, localRows, UnityCatalogClient } from 'unity-catalog';

const warehouse = await mkdtemp(join(tmpdir(), 'governed-sales-'));
const token = randomUUID();
const principal = 'analyst';
const app = await createUnityCatalog({
  database: ':memory:', warehouse, readRows: localRows(warehouse),
  authenticate: bearerTokens({ [token]: { id: principal, attributes: { region: 'eu' } } }),
});
try {
  const path = join(warehouse, 'orders');
  const schema = s.struct({ region: s.string(), cents: s.integer(), account: s.string() });
  await createTable(path, schema, { rows: [
    { region: 'eu', cents: 500, account: 'acct-1234' },
    { region: 'us', cents: 800, account: 'acct-2345' },
    { region: 'eu', cents: 700, account: 'acct-3456' },
  ] });
  const admin = app.as({ id: 'owner', admin: true });
  await admin.create('catalogs', { name: 'shop' });
  await admin.create('schemas', { catalog_name: 'shop', name: 'sales' });
  const table = await admin.create('tables', {
    catalog_name: 'shop', schema_name: 'sales', name: 'orders',
    table_type: 'EXTERNAL', data_source_format: 'DELTA', storage_location: path,
    columns: [
      { name: 'region', type_name: 'STRING' }, { name: 'cents', type_name: 'INT' },
      { name: 'account', type_name: 'STRING' },
    ],
  });
  await admin.grant('catalog', 'shop', [{ principal, add: ['USE CATALOG'] }]);
  await admin.grant('schema', 'shop.sales', [{ principal, add: ['USE SCHEMA'] }]);
  await admin.grant('table', table.full_name, [{ principal, add: ['SELECT'] }]);
  await admin.setPolicy(table.full_name, {
    filter: { column: 'region', op: 'eq', attribute: 'region' },
    masks: { account: { type: 'last4' } },
  });

  const { port } = await app.listen();
  const reader = new UnityCatalogClient({ endpoint: 'http://127.0.0.1:' + port, token });
  const orders = fromSource(({ signal }) => reader.iterateRows(table.full_name, { limit: 1, signal }));
  const rows = await orders.collect();
  assert.deepEqual(rows.map(row => row.account).sort(), ['****1234', '****3456']);
  const db = await DuckDB.open();
  try {
    await db.register('orders', rows);
    const model = parseModel(`
version: 0.3.0.dev0
name: shop
datasets:
  - name: orders
    source: orders
    fields:
      - name: region
        expression: { sql: region }
      - name: amount
        expression: { sql: cents }
    metrics:
      - name: revenue
        expression: { sql: SUM(amount) }
`);
    const query = { dimensions: ['orders.region'], metrics: ['orders.revenue'] };
    const result = await executeQuery(model, query, duckdbExecutor(db));
    assert.deepEqual(fromQueryResult(result).toRecords(), [{ 'orders.region': 'eu', 'orders.revenue': 1200 }]);
    console.log('PASS governed Delta pages through Unity Catalog, Daft, DuckDB, Ossie and pandas');
  } finally {
    await db.close();
  }
} finally {
  await app.close();
  await rm(warehouse, { recursive: true, force: true });
}
