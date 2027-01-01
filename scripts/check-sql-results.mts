import assert from 'node:assert/strict';
import { SqlSession, type QueryPreviewOptions } from 'iceberg-sql';
import { SqlSession as SparkSession, type QueryPreviewOptions as SparkPreviewOptions } from 'spark-sql';

// Each engine has its own SQL value types. Keep the specific parameter types.
const id = 9007199254740993n;
const options = {
  limit: 1, maxResultRows: 2, parameters: [id],
} satisfies QueryPreviewOptions & SparkPreviewOptions;
for (const session of [new SqlSession(), new SparkSession()]) {
  const page = await session.preview('SELECT $1 AS id UNION ALL SELECT $1 AS id', options);
  assert.deepEqual(page.rows, [[id]]);
  assert.equal(page.truncated, true);
  assert.equal(await session.scalar('SELECT $1', options), id);
  const { rows } = await session.stream('SELECT $1 AS id', options);
  assert.deepEqual((await rows.next()).value, [id]);
  await rows.return();
  assert.equal((await rows.next()).done, true);
}
console.log('PASS Iceberg and Spark share parameterized preview options, exact scalars and cursor cleanup');
