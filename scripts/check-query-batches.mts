import assert from 'node:assert/strict';
import { fromQueryStream } from 'daft-typescript';
import { SqlSession as Iceberg } from 'iceberg-sql';
import { SqlSession as Spark } from 'spark-sql';

const sql = 'SELECT CAST(9007199254740993 AS BIGINT) AS id, CAST(NULL AS INT) AS note';
const expected = [{ id: 9007199254740993n, note: null }];
for (const Session of [Iceberg, Spark]) {
  const session = new Session();
  const frame = fromQueryStream(options => session.streamBatches(sql, options));
  assert.deepEqual(await frame.columnNames(), ['id', 'note']);
  assert.deepEqual(await frame.limit(1).collect(), expected);
  assert.deepEqual(await frame.collect(), expected);
  const empty = fromQueryStream(options => session.streamBatches(sql + ' WHERE 1 = 0', options));
  assert.deepEqual(await empty.toColumns(), { id: [], note: [] });
  const reason = { stop: true };
  await assert.rejects(frame.collect({ signal: AbortSignal.abort(reason) }), error => error === reason);
}
console.log('PASS Spark SQL and Iceberg SQL batch streams in Daft');
