import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { Operator } from 'opendal-typescript';
import { transpile } from 'sqlglot-typescript';
import { runJob } from 'seatunnel-typescript';
import { SessionContext } from 'datafusion-typescript';
import { compareFeatures, FeatureStore } from 'chronon-typescript';
import { createFeatureServer, FeatureClient } from 'chronon-typescript/server';

async function withServer(server, run) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    return await run('http://127.0.0.1:' + server.address().port);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

// A gateway serves the latest export even when a worker asks for an older one.
async function readExport() {
  const bytes = Buffer.from(JSON.stringify([
    [10, 1, 5, 9, 100], [20, 2, null, 5, 120], [30, null, 7, 6, 125],
    [40, 3, 9, 8, 127], [50, 4, null, 11, null], [60, 5, 13, 12, null],
  ]));
  const gateway = createServer((_req, res) => {
    res.writeHead(200, { etag: '"orders-2"', 'content-length': bytes.length });
    res.end(bytes);
  });
  return withServer(gateway, async (endpoint) => {
    const op = new Operator('http', { endpoint });
    try {
      await assert.rejects(op.stat('orders', { ifMatch: '"orders-1"' }), { kind: 'ConditionNotMatch' });
      const current = await op.stat('orders', { ifMatch: '"orders-2"' });
      const source = op.openSnapshot(op.snapshot('orders', current));
      return JSON.parse(Buffer.concat(await Array.fromAsync(source)).toString());
    } finally {
      await op.close();
    }
  });
}

function eligibleOrders(rows) {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`
      CREATE TABLE orders (id INTEGER, account INTEGER, actual INTEGER, estimate REAL, score INTEGER);
      CREATE TABLE blocked (account INTEGER);
      INSERT INTO blocked VALUES (1), (1), (NULL);
    `);
    const insert = db.prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?)');
    for (const row of rows) insert.run(...row);
    const [sql] = transpile('SELECT * FROM orders ANTI JOIN blocked USING (account) ORDER BY id', {
      read: 'duckdb', write: 'sqlite', unsupportedLevel: 'raise',
    });
    return db.prepare(sql).all().map((row) => ({ ...row }));
  } finally {
    db.close();
  }
}

async function calculateFeatures(rows) {
  const schema = { fields: { id: 'int', account: 'int', actual: 'int', estimate: 'double', score: 'int' } };
  const { outputs } = await runJob({
    source: { Memory: { rows, schema, plugin_output: 'orders' } },
    transform: { Sql: { query: 'SELECT id, score, COALESCE(actual, estimate) / 2 AS share FROM orders' } },
    sink: { Memory: {} },
  });
  assert.deepEqual(outputs.result.map((r) => r.share), [2.5, 3.5, 4.5, 5.5, 6.5]);
  const ctx = new SessionContext();
  try {
    ctx.register('orders', ctx.fromRows(outputs.result));
    return await ctx.sql(`
      SELECT id, share, count(*) OVER (
        ORDER BY arrow_cast(score, 'Int8') NULLS LAST
        RANGE BETWEEN CURRENT ROW AND 10 FOLLOWING
      ) AS nearby FROM orders ORDER BY id
    `).toRows();
  } finally {
    await ctx.close();
  }
}

async function checkLiveFeatures(rows) {
  const store = new FeatureStore({
    groupBys: [],
    joins: [{
      name: 'dispatch', joinParts: [],
      externalParts: [{ source: 'orders', keys: ['id'], fields: ['share', 'nearby'] }],
    }],
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  // The provider fills one reusable object for each lookup in the batch.
  const buffer = {};
  const service = createFeatureServer(store, {
    providers: { orders: ({ id }) => Object.assign(buffer, byId.get(id)) },
  });
  const replies = await withServer(service, (url) =>
    new FeatureClient(url).fetch('join', 'dispatch', rows.map(({ id }) => ({ id }))),
  );
  const online = replies.map(({ status, entityKeys, features }) => {
    assert.equal(status, 'Success');
    return { id: entityKeys.id, share: features.ext_orders_share, nearby: features.ext_orders_nearby };
  });
  const { totals } = compareFeatures(rows, online, { keys: ['id'] });
  assert.equal(totals.match, rows.length);
  return online;
}

const eligible = eligibleOrders(await readExport());
assert.deepEqual(eligible.map((r) => r.id), [20, 30, 40, 50, 60]);
const offline = await calculateFeatures(eligible);
assert.deepEqual(offline.map((r) => r.nearby), [3, 2, 1, 2, 2]);
console.table(await checkLiveFeatures(offline));
