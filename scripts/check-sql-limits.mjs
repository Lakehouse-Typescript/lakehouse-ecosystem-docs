import assert from 'node:assert/strict';

const name = process.argv[2];
const { SqlSession } = await import(name);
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
