import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DebeziumEngine, FileSourceOffsetStore, SqliteSourceConnector, relationalChangeConsumer } from 'debezium';
import { Change, pipeline } from 'seatunnel-typescript';

const topic = 'shop.orders';
const partition = { server: 'shop' };

// Each file represents a stable interval of the SQLite change log.
export async function capture(baseDir) {
  const databaseFilePath = join(baseDir, 'shop.sqlite');
  const source = new DatabaseSync(databaseFilePath);
  const offset = value => String(value).padStart(19, '0');
  const file = (first, last) => `orders-${offset(first)}-${offset(last)}.arrows`;
  const sink = {
    plugin_name: 'LocalFile', file_format_type: 'arrow', data_save_mode: 'DROP_DATA',
    arrow_batch_rows: 2, row_kind_column: '_change',
    schema: { fields: { id: 'bigint', amount: 'decimal(20,4)', city: 'string', created: 'timestamp_tz' } },
  };
  const attempts = [];
  const consumer = relationalChangeConsumer({
    topic,
    async write(changes) {
      const events = changes.map(({ row, kind }) => new Change(row, kind));
      attempts.push(changes.map(({ kind, record }) => [kind, record.sourceOffset.change_id]));
      const path = file(changes[0].record.sourceOffset.change_id, changes.at(-1).record.sourceOffset.change_id);
      await pipeline(events).write({ ...sink, path }, { baseDir });
      if (attempts.length === 2) throw new Error('interrupted after file publication');
    },
  });

  async function run(first) {
    const offsets = await FileSourceOffsetStore.open(join(baseDir, 'offsets.json'));
    const signal = AbortSignal.timeout(10000);
    const engine = new DebeziumEngine({
      connector: new SqliteSourceConnector({
        databaseFilePath, topicPrefix: 'shop', snapshotMode: 'no_data', pollIntervalMs: 5, cdcLogBatchSize: 2,
      }),
      consumer, offsets, config: { 'offset.commit.policy': 'always' },
      connectorCallback: { taskStarted() {
        if (!first) return;
        source.exec(`
          BEGIN;
          INSERT INTO orders VALUES (9007199254740993, '1234567890123456.7890', 'Zürich', '1969-12-31T23:59:59.999999Z');
          INSERT INTO orders VALUES (9007199254740994, '7.0000', 'Oslo', '2026-01-01T00:00:00.000001Z');
          UPDATE orders SET amount='-23.0001', city=NULL WHERE id=9007199254740993;
          DELETE FROM orders WHERE id=9007199254740994;
          COMMIT;
        `);
      } },
      shutdown: { after: ({ record }) => record().topic === topic && record().value === null },
    });
    try {
      if (first) {
        await assert.rejects(engine.run({ signal }), /interrupted after file publication/);
        assert.equal(BigInt((await offsets.getOffset(partition)).change_id), 2n);
      } else {
        await engine.run({ signal });
        signal.throwIfAborted();
        assert.equal(BigInt((await offsets.getOffset(partition)).change_id), 4n);
      }
    } finally {
      await offsets.close();
    }
  }

  try {
    source.exec('PRAGMA journal_mode=WAL; CREATE TABLE orders(id INTEGER PRIMARY KEY, amount TEXT, city TEXT, created TEXT)');
    await run(true);
    const names = [file(1, 2), file(3, 4)];
    const outputs = names.map(name => join(baseDir, name));
    const original = await Promise.all(outputs.map(path => readFile(path)));
    await run(false);
    assert.equal(attempts.length, 3);
    assert.deepEqual(attempts[2], attempts[1]);
    assert.deepEqual(attempts.slice(0, 2).flat(), [
      ['INSERT', 1n], ['INSERT', 2n], ['UPDATE_BEFORE', 3n], ['UPDATE_AFTER', 3n], ['DELETE', 4n],
    ]);
    assert.deepEqual((await readdir(baseDir)).filter(name => name.endsWith('.arrows')).sort(), names);
    assert.deepEqual(await Promise.all(outputs.map(path => readFile(path))), original);
    console.log('Debezium → SeaTunnel    5 images in 2 files, replayed offsets 3 and 4');
    return outputs;
  } finally {
    source.close();
  }
}
