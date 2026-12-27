import assert from 'node:assert/strict';

const name = process.argv[2];
const { SqlSession, namedRows } = await import(name);
const sql = 'SELECT 1 AS id UNION ALL SELECT 2 AS id';

for (const method of ['query', 'stream', 'streamBatches']) {
  async function read(options, maxResultRows) {
    const session = new SqlSession(options);
    const result = await session[method](sql, { maxResultRows });
    if (method === 'query') return result.rows.length;
    let count = 0;
    for await (const item of result.batches ?? result.rows) {
      count += method === 'streamBatches' ? item.rowCount : 1;
    }
    return count;
  }

  const over = { name: 'SqlLimitError', limitName: 'maxResultRows', limit: 1 };
  assert.equal(await read({}, 2), 2);
  await assert.rejects(read({}, 1), over);
  const limits = { maxResultRows: 1 };
  await assert.rejects(read({ access: 'restricted', limits }, 3), over);
  const full = read({ access: 'full', limits }, 3);
  if (method === 'query') await assert.rejects(full, over);
  else assert.equal(await full, 2);
}
console.log('PASS', name, 'row limits across query, stream and streamBatches');

for (const method of ['query', 'stream', 'streamBatches']) {
  const session = new SqlSession();
  const collect = async (statement, options) => {
    const result = await session[method](statement, options);
    const rows = [];
    for await (const item of result.batches ?? result.rows) {
      if (method === 'streamBatches') rows.push(item.rowCount);
      else rows.push(1);
    }
    return rows.reduce((sum, count) => sum + count, 0);
  };
  assert.equal(await collect('SELECT 1 AS id WHERE 1 = 0'), 0);
  const reason = new Error('caller stopped the read');
  await assert.rejects(collect(sql, { signal: AbortSignal.abort(reason) }), error => error === reason);

  if (method !== 'query') {
    const result = await session[method](sql, { batchSize: 1 });
    const reader = (result.batches ?? result.rows)[Symbol.asyncIterator]();
    assert.equal((await reader.next()).done, false);
    await reader.return();
    assert.equal((await reader.next()).done, true);
  }
  assert.equal(await collect(sql), 2);
}
console.log('PASS', name, 'empty results, cancellation, early return and session reuse');

for (const method of ['query', 'stream', 'streamBatches']) {
  const session = new SqlSession();
  const result = await session[method](
    'SELECT CAST(9007199254740993 AS BIGINT) AS id, CAST(NULL AS INT) AS missing',
  );
  assert.deepEqual(await Array.fromAsync(namedRows(result)), [{ id: 9007199254740993n, missing: null }]);
  const projection = await session[method]('SELECT 7 AS id, 8 AS unused, NULL AS note');
  const selected = await Array.fromAsync(namedRows(projection, { columns: ['note', 'id'] }));
  assert.deepEqual(selected, [{ note: null, id: 7 }]);
  assert.deepEqual(Object.keys(selected[0]), ['note', 'id']);
  const controller = new AbortController();
  const rows = namedRows(await session[method](sql), { signal: controller.signal });
  assert.deepEqual((await rows.next()).value, { id: 1 });
  controller.abort(new Error('preview complete'));
  await assert.rejects(rows.next(), error => error === controller.signal.reason);
  const duplicate = await session[method]('SELECT 1 AS id, 2 AS id');
  await assert.rejects(Array.fromAsync(namedRows(duplicate)), { sqlCode: 'AMBIGUOUS_COLUMN' });
}
console.log('PASS', name, 'named rows preserve exact values and require unique aliases');
