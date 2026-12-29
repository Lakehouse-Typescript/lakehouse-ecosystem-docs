import assert from 'node:assert/strict';
import { FileBasedSource, snapshotFileReader } from 'airbyte-typescript/connectors/file-based';
import { tableFromArrays, tableToIPC, vectorFromArray, decimal } from 'arrow-typescript';
import { Pipeline } from 'beam-typescript';
import { readArrow } from 'beam-typescript/arrow';
import { Operator } from 'opendal-typescript';

const storage = new Operator('memory', { versioning: true });
const path = 'exports/orders.arrow';
const columns = ['id', 'amount'];
async function save(id) {
  const table = tableFromArrays({
    id: [id],
    attachment: [new Uint8Array(1024 * 1024).fill(7)],
    amount: vectorFromArray([-230001n], decimal(20, 4)),
  });
  const metadata = await storage.write(path, tableToIPC(table, 'file'));
  return JSON.parse(JSON.stringify(storage.snapshot(path, metadata)));
}

const original = await save(9007199254740993n);
const replacement = await save(9007199254740994n);
assert.equal(original.size, replacement.size);
assert.notEqual(original.version, replacement.version);

// Count what the consumers request from an actual OpenDAL snapshot.
let bytes = 0;
const metered = {
  openSnapshot(receipt, options) {
    const source = storage.openSnapshot(receipt, options);
    return {
      size: source.size,
      async readRange(offset, length, signal) {
        const data = await source.readRange(offset, length, signal);
        bytes += data.byteLength;
        return data;
      },
      [Symbol.asyncIterator]() { assert.fail('expected only range reads'); },
    };
  },
};
const result = await new Pipeline()
  .apply(readArrow(metered.openSnapshot(original), { format: 'file', columns }))
  .collect();
assert.deepEqual(result, [{ id: 9007199254740993n, amount: -230001n }]);
const beamBytes = bytes;
assert.ok(beamBytes > 0 && beamBytes < 8192);

async function read(snapshot, state = []) {
  bytes = 0;
  const source = new FileBasedSource({ reader: snapshotFileReader(metered, [{ snapshot }]) });
  const config = { streams: [{ name: 'orders', format: 'feather', reader_options: { columns } }] };
  const catalog = { streams: [{ stream: { name: 'orders' }, sync_mode: 'incremental', destination_sync_mode: 'append' }] };
  const rows = [];
  const next = [];
  for await (const message of source.read(config, catalog, state)) {
    if (message.type === 'RECORD') {
      const { id, amount } = message.record.data;
      rows.push({ id, amount });
    }
    if (message.type === 'STATE') next.push(message.state);
  }
  return { rows, next, bytes };
}

const first = await read(original);
assert.deepEqual(first.rows, [{ id: '9007199254740993', amount: '-23.0001' }]);
assert.ok(first.bytes > 0 && first.bytes < 8192);
assert.equal(first.next.length, 1);
const repeat = await read(original, first.next);
assert.deepEqual(repeat.rows, []);
assert.equal(repeat.bytes, 0);
const changed = await read(replacement, first.next);
assert.deepEqual(changed.rows, [{ id: '9007199254740994', amount: '-23.0001' }]);
console.log(`OpenDAL → Beam/Airbyte  ${beamBytes} and ${first.bytes} of ${original.size} bytes, 0 on replay`);
