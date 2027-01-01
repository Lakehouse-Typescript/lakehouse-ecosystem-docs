import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { tableFromIPC as apache } from 'apache-arrow';
import { tableFromIPC as local } from 'arrow-typescript';
import { arrowSource, SqlSession as Spark, decimal, timestamp } from 'spark-sql';
import { SqlSession as Iceberg } from 'iceberg-sql';
import { DuckLake } from 'ducklake-typescript';
import { CatalogManager, MemoryConnector, QueryEngine, QueryManager } from 'trino-typescript';

const expected = [
  [9007199254740992n, '-12345678901234567890123456789.123456789', 1700000000000000001n],
  [9007199254740993n, '0.000000001', 1700000000000000002n],
  [9007199254740994n, null, null],
];
const session = { user: 'reader', catalog: 'memory', schema: 'default', properties: {} };
const lake = await DuckLake.open('ledger.sqlite');
try {
  for (const format of ['arrow', 'stream']) {
    const bytes = await readFile('ledger.' + format);
    for (const [reader, decode] of Object.entries({ apache, local })) {
      const table = decode(bytes);
      const name = 'ledger_' + format + '_' + reader;
      await lake.createTableFromArrow(name, table);
      const rows = await lake.read(name);
      rows.sort((a, b) => Number(a.id - b.id));
      assert.deepEqual(rows.map(row => [row.id, row.amount, row.posted]), expected);

      const source = arrowSource(table, 1);
      const sqlRows = expected.map(([id, amount, posted]) => [
        id, amount === null ? null : decimal(amount), posted === null ? null : timestamp(posted, true),
      ]);
      for (const engine of [new Spark(), new Iceberg()]) {
        engine.register('ledger', source);
        const result = await engine.query('SELECT id, amount, posted FROM ledger ORDER BY id');
        assert.deepEqual(result.rows, sqlRows);
      }

      const memory = new MemoryConnector();
      memory.registerArrow('default', 'ledger', table.select(['id', 'amount']));
      const queries = new QueryManager(new QueryEngine(new CatalogManager().register('memory', memory)));
      const result = await queries.submit('SELECT id, amount FROM ledger ORDER BY id', session, { integers: 'bigint' });
      assert.equal(result.error, undefined);
      assert.deepEqual(result.data, expected.map(([id, amount]) => [id, amount]));
      console.log('PASS', name, 'DuckLake, Spark SQL, Iceberg SQL and Trino');
    }
  }
} finally {
  await lake.close();
}
