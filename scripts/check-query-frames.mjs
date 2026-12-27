import assert from 'node:assert/strict';

const packages = new Set(process.argv.slice(2));
const pandas = packages.has('pandas-typescript') ? await import('pandas-typescript') : undefined;
const daft = packages.has('daft-typescript') ? await import('daft-typescript') : undefined;
const translator = packages.has('sqlglot-typescript') ? await import('sqlglot-typescript') : undefined;
const sql = "SELECT CAST(9007199254740993 AS BIGINT) AS id, CAST(NULL AS INT) AS missing, 'tea' AS item";
const postgres = "SELECT 9007199254740993::BIGINT AS id, NULL::INT AS missing, 'tea' AS item";
const columns = ['id', 'missing', 'item'];
const expected = [{ id: 9007199254740993n, missing: null, item: 'tea' }];
const frames = [pandas && 'pandas', daft && 'Daft'].filter(Boolean).join(' and ');

async function check(name, db, query = sql) {
  for (const [statement, records] of [[query, expected], [query + ' WHERE 1 = 0', []]]) {
    const result = await db.query(statement);
    if (pandas) {
      const frame = pandas.fromQueryResult(result);
      assert.deepEqual(frame.columns, columns, name);
      assert.deepEqual(frame.toRecords(), records, name);
    }
    if (daft) {
      const frame = daft.fromQueryResult(result);
      assert.deepEqual(await frame.columnNames(), columns, name);
      assert.deepEqual(await frame.collect(), records, name);
    }
  }
  console.log('PASS', name, 'query results in', frames, 'including empty results');
}

for (const [name, engine, write] of [
  ['duckdb-typescript', 'DuckDB', 'duckdb'],
  ['doris-typescript', 'Doris', 'doris'],
  ['greptime-typescript', 'Greptime', 'generic'],
]) {
  if (!packages.has(name)) continue;
  const db = await (await import(name))[engine].open();
  try {
    const queries = translator
      ? translator.transpile(postgres, { read: 'postgres', write, unsupportedLevel: 'raise' })
      : [sql];
    assert.equal(queries.length, 1);
    await check(name, db, queries[0]);
    if (translator) console.log('PASS SQLGlot PostgreSQL casts in', name);
  } finally {
    await db.close();
  }
}

for (const name of ['spark-sql', 'iceberg-sql']) {
  if (!packages.has(name)) continue;
  const { SqlSession } = await import(name);
  const session = new SqlSession();
  await check(name, session);
  const duplicate = await session.query('SELECT 1 AS id, 2 AS id');
  if (pandas) assert.throws(() => pandas.fromQueryResult(duplicate), /unique/i);
  if (daft) {
    assert.throws(() => daft.fromQueryResult(duplicate), /duplicate/i);
    const stream = daft.fromQueryStream(options => session.stream(sql, options));
    assert.deepEqual(await stream.columnNames(), columns);
    assert.deepEqual(await stream.limit(1).collect(), expected);
    assert.deepEqual(await stream.collect(), expected);
    console.log('PASS', name, 'cursor replay in Daft');
  }
}
