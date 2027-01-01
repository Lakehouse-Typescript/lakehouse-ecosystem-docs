import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as arrow from 'arrow-typescript';

const consumers = new Set(process.argv.slice(2));
const low = 9007199254740992n;
const ids = [low, low, low, low + 1n, low + 1n, low + 1n];
const cities = ['Oslo', 'Oslo', null, null, '東京', '東京'];
const expected = ids.map((id, i) => [id, cities[i]]);
const compare = rows => assert.deepEqual(rows, expected);

async function check(table, format) {
  const amount = arrow.vectorFromArray([-12345678901234567890123456789123456789n, 1n], arrow.decimal(38, 9));
  if (consumers.has('ducklake-typescript')) {
    const { DuckLake } = await import('ducklake-typescript');
    const directory = await mkdtemp(join(tmpdir(), 'arrow-runs-'));
    try {
      const lake = await DuckLake.open(join(directory, 'lake.sqlite'));
      try {
        await lake.createTableFromArrow('events', table);
        const rows = await lake.read('events');
        compare(rows.sort((a, b) => a.seq - b.seq).map(row => [row.id, row.city]));

        const exact = arrow.tableFromArrays({
          amount,
          instant: arrow.vectorFromArray([-1n, 1n], arrow.timestamp('ns', 'Asia/Tokyo')),
          local: arrow.vectorFromArray([-1n, null], arrow.timestamp('ms')),
        });
        await lake.createTableFromArrow('ledger', arrow.tableFromIPC(arrow.tableToIPC(exact, format)));
        assert.deepEqual(await lake.read('ledger'), [
          { amount: '-12345678901234567890123456789.123456789', instant: -1n, local: -1000n },
          { amount: '0.000000001', instant: 1n, local: null },
        ]);
      } finally {
        await lake.close();
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
  const sql = 'SELECT id, city FROM events ORDER BY seq';
  if (consumers.has('spark-sql')) {
    const { SqlSession, arrowSource } = await import('spark-sql');
    const provider = arrowSource(table, 2);
    const sessions = [new SqlSession()];
    if (consumers.has('iceberg-sql')) {
      const iceberg = await import('iceberg-sql');
      sessions.push(new iceberg.SqlSession());
    }
    await Promise.all(sessions.map(async session => {
      session.register('events', provider);
      compare((await session.query(sql)).rows);
      assert.deepEqual((await session.query('SELECT count(*) FROM events')).rows, [[6n]]);
    }));
  }
  if (consumers.has('trino-typescript')) {
    const { QueryEngine, QueryManager, CatalogManager, MemoryConnector } = await import('trino-typescript');
    const memory = new MemoryConnector(2);
    memory.registerArrow('default', 'events', table);
    const manager = new QueryManager(new QueryEngine(new CatalogManager().register('memory', memory)), 2);
    const session = { user: 'reader', catalog: 'memory', schema: 'default', properties: {} };
    const pages = await Array.fromAsync(manager.pages(sql, session, { integers: 'bigint' }));
    assert.equal(pages.at(-1)?.state, 'FINISHED');
    compare(pages.flatMap(page => page.data));
    const ledger = arrow.tableFromIPC(arrow.tableToIPC(arrow.tableFromArrays({ amount }), format));
    memory.registerArrow('default', 'ledger', ledger);
    const result = await manager.submit('SELECT amount FROM ledger ORDER BY amount', session);
    assert.equal(result.error, undefined);
    assert.deepEqual(result.data, [['-12345678901234567890123456789.123456789'], ['0.000000001']]);
  }
  if (consumers.has('onnx-typescript')) {
    const { createTableFeeds, modelFromJson } = await import('onnx-typescript');
    const input = [{ name: 'id', type: { tensorType: {
      elemType: 7, shape: { dim: [{ dimParam: 'rows' }] },
    } } }];
    const feeds = createTableFeeds(modelFromJson({ graph: { name: 'events', input } }));
    assert.deepEqual(feeds(table).id.data, BigInt64Array.from(ids));
  }
  if (consumers.has('sklearn-typescript')) {
    const { NamedTransformer, StandardScaler } = await import('sklearn-typescript');
    const scaler = new NamedTransformer(new StandardScaler(), ['cost']);
    assert.deepEqual(scaler.fitTransform(table), [[-1], [-1], [-1], [1], [1], [1]]);
  }
}

if (consumers.size && 'runEndEncoded' in arrow) {
  const runs = (width, type, values) => arrow.vectorFromArray(
    [values[0], ...values, values.at(-1)], arrow.runEndEncoded(width, type),
  );
  // Slice inside the first and last runs. Runs and two-row pages cross at different offsets.
  const source = arrow.tableFromArrays({
    seq: Int32Array.from({ length: 8 }, (_, i) => i),
    id: runs('int64', 'int64', ids),
    city: runs('int16', 'utf8', cities),
    cost: runs('int32', 'float64', [1, 1, 1, 3, 3, 3]),
  }).slice(1, 7);
  for (const format of ['file', 'stream']) {
    await check(arrow.tableFromIPC(arrow.tableToIPC(source, format)), format);
  }
  console.log('PASS sliced Arrow runs with', [...consumers].join(', '));
}
