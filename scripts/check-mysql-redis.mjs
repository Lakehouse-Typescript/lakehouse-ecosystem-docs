import assert from 'node:assert/strict';
import { MySQL } from 'mysql-database-typescript';
import { MySqlProtocolClient } from 'mysql-protocol';
import {
  RedisProtocolClient, RedisProtocolServer, bulkString, command, decodeRespValues,
  encodePipeline, nullBulkString, simpleError, simpleString,
} from 'redis-platform';

const host = '127.0.0.1';
const cache = new Map();
const redis = new RedisProtocolServer({
  host, port: 0,
  execute({ name, args }) {
    const key = args[0].toString();
    if (name === 'SET') {
      cache.set(key, args[1]);
      return simpleString('OK');
    }
    if (name === 'GET') return cache.has(key) ? bulkString(cache.get(key)) : nullBulkString();
    return simpleError('ERR unsupported command');
  },
});

const db = await MySQL.open();
let sql, client;
try {
  const id = 18446744073709551615n;
  const payload = Buffer.from([0, 13, 10, 255]);
  db.exec('CREATE TABLE items (id BIGINT UNSIGNED PRIMARY KEY, payload BLOB, price DECIMAL(9,2))');
  db.query('INSERT INTO items VALUES (?, ?, ?)', [id, payload, '9.50']);
  const server = await db.listen({ host, port: 0, authentication: { mode: 'trust' } });
  sql = await MySqlProtocolClient.connect({ host, port: server.address().port, user: 'app', database: 'test' });
  const query = 'SELECT id AS v, payload AS v, price AS v FROM items WHERE id = ?';
  const rows = await sql.queryArrays(query, [id]);
  assert.deepEqual(rows, db.queryArray(query, [id]).rows);
  assert.deepEqual(rows, [[id, payload, '9.50']]);

  const [[key, bytes, price]] = rows;
  const { port } = await redis.listen();
  client = await RedisProtocolClient.connect({ host, port });
  const commands = [
    ['SET', key, bytes], ['SET', `price:${key}`, price],
    ['GET', id.toString()], ['GET', `price:${id}`],
  ];
  assert.deepEqual(decodeRespValues(encodePipeline(commands)), commands.map(command));
  const replies = await client.pipeline(commands);
  assert.deepEqual(replies, [simpleString('OK'), simpleString('OK'), bulkString(payload), bulkString('9.50')]);
  console.log('PASS MySQL and Redis preserve unsigned IDs, binary payloads and exact decimals');
} finally {
  try {
    await Promise.all([client?.close(), sql?.close()]);
  } finally {
    await Promise.all([redis.close(), db.close()]);
  }
}
