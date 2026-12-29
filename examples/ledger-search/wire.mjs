import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ClickHouseEngine, MergeTreeStore, closeHttpServer, createHttpServer } from 'clickhouse-typescript';
import { Doris } from 'doris-typescript';
import { MySqlProtocolClient } from 'mysql-protocol';

const path = await mkdtemp(join(tmpdir(), 'columnar-relay-'));
const store = new MergeTreeStore(path);
await store.open();
const engine = new ClickHouseEngine(store);
const source = createHttpServer(engine);
const db = await Doris.open();
try {
  source.listen(0, '127.0.0.1');
  await once(source, 'listening');
  const password = randomUUID();
  const target = await db.listen({ host: '127.0.0.1', password });
  const client = await MySqlProtocolClient.connect({
    host: '127.0.0.1',
    port: target.mysql.port,
    user: 'root',
    password,
    database: 'test',
  });
  try {
    for (const format of ['ArrowStream', 'Arrow']) {
      const table = format.toLowerCase() + '_rows';
      await db.query(`CREATE TABLE ${table} (
        id BIGINT NOT NULL, amount DECIMAL(20,4), note STRING, created DATETIME(6)
      ) DUPLICATE KEY(id) DISTRIBUTED BY HASH(id) BUCKETS 1`);
      const response = await fetch('http://127.0.0.1:' + source.address().port, {
        method: 'POST',
        body: `SELECT toInt64(number + 9007199254740993) AS id,
            CAST('1234567890123456.7890' AS Decimal(20,4)) AS amount,
            if(number = 1, NULL, 'Zürich') AS note,
            toDateTime64('1969-12-31 23:59:59.999999', 6, 'UTC') AS created
          FROM numbers(3) ORDER BY id
          SETTINGS output_format_arrow_record_batch_size=2, output_format_arrow_string_as_string=${format === 'ArrowStream' ? 1 : 0}
          FORMAT ${format}`,
      });
      if (!response.ok) throw new Error(await response.text());
      const contentType = response.headers.get('content-type');
      const url = 'http://127.0.0.1:' + target.http.port + '/api/test/' + table + '/_stream_load';
      const receipt = await fetch(url, {
        method: 'PUT',
        headers: {
          authorization: 'Basic ' + Buffer.from('root:' + password).toString('base64'),
          'content-type': contentType,
          label: table + '_1',
        },
        body: response.body,
        duplex: 'half',
      });
      if (!receipt.ok) throw new Error(await receipt.text());
      const result = await receipt.json();
      assert.equal(result.Status, 'Success', result.Message);
      assert.equal(result.NumberLoadedRows, 3);
      const rows = await client.queryRows(`SELECT * FROM ${table} ORDER BY id`);
      assert.equal(
        contentType?.split(';')[0],
        'application/vnd.apache.arrow.' + (format === 'ArrowStream' ? 'stream' : 'file'),
      );
      assert.deepEqual(
        rows,
        ['Zürich', null, 'Zürich'].map((note, i) => ({
          id: 9007199254740993n + BigInt(i),
          amount: '1234567890123456.7890',
          note,
          created: '1969-12-31 23:59:59.999999',
        })),
      );
      console.log(format, 'verified three SQL rows through the MySQL protocol.');
    }
  } finally {
    await client.close();
  }
} finally {
  await closeHttpServer(source);
  await db.close();
  await rm(path, { recursive: true, force: true });
}
