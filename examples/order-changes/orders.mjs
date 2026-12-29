import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { FileBasedSource, snapshotFileReader } from 'airbyte-typescript/connectors/file-based';
import { openIPCStream } from 'arrow-typescript';
import { Pipeline } from 'beam-typescript';
import { readArrow, writeArrow } from 'beam-typescript/arrow';
import { Operator } from 'opendal-typescript';
import { capture } from './capture.mjs';

async function publish(inputs, baseDir) {
  const storage = new Operator('memory');
  const files = [];
  const header = await openIPCStream(createReadStream(inputs[0]));
  const { schema } = header;
  await header.close();
  for (const input of inputs) {
    const path = 'current-' + basename(input);
    const output = join(baseDir, path);
    const run = (source) => new Pipeline()
      .apply(readArrow(source, { format: 'stream', requireEndMarker: true }))
      .filter(row => row._change !== 'UPDATE_BEFORE')
      .apply(writeArrow(output, schema, {
        batchSize: 2, overwrite: true, compression: 'lz4', dictionaryColumns: ['_change'],
      }));
    await run(input);
    if (input === inputs[0]) {
      const published = await readFile(output);
      async function* interrupted() {
        yield* createReadStream(inputs[1]);
        throw new Error('transfer failed after the end marker');
      }
      await assert.rejects(run(interrupted()), /transfer failed/);
      assert.deepEqual(await readFile(output), published);
    }
    const metadata = await storage.writeStream(path, createReadStream(output));
    // Padded log positions define source order, including when the listing is reversed.
    files.unshift({ snapshot: storage.snapshot(path, metadata) });
  }
  console.log('Beam → OpenDAL          4 changes published, previous file retained on interrupted rewrite');
  return { storage, files: JSON.parse(JSON.stringify(files)) };
}

function sourceFor({ storage, files }, interrupt) {
  const reader = snapshotFileReader(storage, files);
  if (!interrupt) return new FileBasedSource({ reader });
  const original = reader.openFile.bind(reader);
  const last = files[0].snapshot.path;
  return new FileBasedSource({ reader: {
    listFiles: reader.listFiles.bind(reader),
    async *openFile(config, file, signal) {
      yield* await original(config, file, signal);
      if (file.name === last) throw new Error('lost final acknowledgement');
    },
  } });
}

const config = {
  checkpoint_interval_files: 1,
  streams: [{ name: 'orders', globs: ['*.arrows'], format: 'feather', reader_options: { timestamps: 'iso8601' } }],
};
const catalog = { streams: [{ stream: { name: 'orders' }, sync_mode: 'incremental', destination_sync_mode: 'append' }] };

// Commit a file's rows and its checkpoint together. A new process can read both from disk.
async function sync(target, blob, interrupt = false) {
  const db = new DatabaseSync(target);
  let rows = 0;
  let checkpoints = 0;
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, amount TEXT, city TEXT, created TEXT);
      CREATE TABLE IF NOT EXISTS cursor(slot INTEGER PRIMARY KEY, state TEXT);
      BEGIN;
    `);
    const previous = db.prepare('SELECT state FROM cursor WHERE slot=1').get();
    const state = previous ? [JSON.parse(previous.state)] : [];
    const upsert = db.prepare('INSERT OR REPLACE INTO orders VALUES (?,?,?,?)');
    const remove = db.prepare('DELETE FROM orders WHERE id=?');
    const save = db.prepare('INSERT OR REPLACE INTO cursor VALUES (1,?)');
    for await (const message of sourceFor(blob, interrupt).read(config, catalog, state)) {
      if (message.type === 'RECORD') {
        const { id, amount, city, created, _change } = message.record.data;
        if (!previous && rows === 0) assert.equal(amount, '1234567890123456.7890');
        if (_change === 'DELETE') remove.run(id);
        else {
          assert.ok(_change === 'INSERT' || _change === 'UPDATE_AFTER');
          upsert.run(id, amount, city, created);
        }
        rows++;
      } else if (message.type === 'STATE') {
        save.run(JSON.stringify(message.state));
        db.exec('COMMIT; BEGIN');
        checkpoints++;
      }
    }
    db.exec('COMMIT');
    return { rows, checkpoints };
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    if (interrupt) {
      assert.equal(rows, 4);
      assert.equal(checkpoints, 1);
      const amounts = db.prepare('SELECT amount FROM orders ORDER BY id').all().map(row => row.amount);
      assert.deepEqual(amounts, ['1234567890123456.7890', '7.0000']);
      assert.equal(db.prepare('SELECT count(*) AS n FROM cursor').get().n, 1);
    }
    throw error;
  } finally {
    db.close();
  }
}

const baseDir = await mkdtemp(join(tmpdir(), 'order-changes-'));
try {
  const blob = await publish(await capture(baseDir), baseDir);
  const target = join(baseDir, 'target.sqlite');
  await assert.rejects(sync(target, blob, true), error => (error.cause ?? error).message === 'lost final acknowledgement');
  assert.deepEqual(await sync(target, blob), { rows: 2, checkpoints: 1 });
  assert.equal((await sync(target, blob)).rows, 0);
  const clean = join(baseDir, 'uninterrupted.sqlite');
  assert.deepEqual(await sync(clean, blob), { rows: 4, checkpoints: 2 });
  const db = new DatabaseSync(target, { readOnly: true });
  try {
    const orders = db.prepare('SELECT * FROM orders').all().map(row => ({ ...row }));
    assert.deepEqual(orders, [{
      id: '9007199254740993', amount: '-23.0001', city: null, created: '1969-12-31T23:59:59.999999Z',
    }]);
    const uninterrupted = new DatabaseSync(clean, { readOnly: true });
    try {
      assert.deepEqual(uninterrupted.prepare('SELECT * FROM orders').all().map(row => ({ ...row })), orders);
    } finally {
      uninterrupted.close();
    }
    console.log('Airbyte → SQLite        2 rows committed, 2 rolled back and replayed, 0 on restart');
    console.log(JSON.stringify(orders[0]));
  } finally {
    db.close();
  }
} finally {
  await rm(baseDir, { recursive: true, force: true });
}
