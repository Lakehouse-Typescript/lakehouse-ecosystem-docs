import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { field, list, openIPCFileAsync, schema, tableToIPC } from 'arrow-typescript';
import { fromRows, fromSource } from 'daft-typescript';
import { appendLanceDataset, createLanceDataset, LanceDataset } from 'lance-typescript';
import { NodeLanceStorage } from 'lance-typescript/node';
import { Operator } from 'opendal-typescript';

const layout = schema([field('id', 'int64', false), field('embedding', list('float32', false), false)]);
const vectorDimensions = { embedding: 3 };
const options = { schema: layout, batchSize: 2 };
function frame(start, fail = false) {
  return fromSource(
    async function* () {
      for (let i = start; i < start + 6; i++) {
        yield { id: BigInt(i), embedding: [i, 1, 0] };
      }
      if (fail) throw new Error('Upstream connection ended before acknowledgement');
    },
    ['id', 'embedding'],
  );
}

const dir = await mkdtemp(join(tmpdir(), 'shipment-retry-'));
const storage = new NodeLanceStorage(join(dir, 'data'));
const op = new Operator('memory', { versioning: true });
try {
  // The first delivery can be empty. Its schema still defines the embedding width.
  const empty = await createLanceDataset(
    new NodeLanceStorage(join(dir, 'empty')),
    fromRows([]).intoArrowBatches(options),
    { vectorDimensions },
  );
  assert.equal(await empty.countRows(), 0n);
  assert.deepEqual(empty.schema.map((column) => column.name), ['id', 'embedding']);
  const original = await createLanceDataset(storage, frame(1).intoArrowBatches(options), {
    vectorDimensions,
  });
  assert.equal(original.version, 1n);
  assert.equal(await original.countRows(), 6n);
  let supplied = 0;
  async function* interrupted() {
    for await (const batch of frame(7, true).intoArrowBatches(options)) {
      supplied++;
      yield batch;
    }
  }
  await assert.rejects(
    appendLanceDataset(storage, interrupted(), { vectorDimensions }),
    /Upstream connection/,
  );
  assert.ok(supplied >= 2);
  const reopened = await LanceDataset.open(storage);
  assert.equal(reopened.version, 1n);
  assert.equal(await reopened.countRows(), 6n);
  const updated = await appendLanceDataset(storage, frame(7).intoArrowBatches(options), { vectorDimensions });
  assert.equal(updated.version, 2n);
  assert.equal(await updated.countRows(), 12n);
  const fieldId = updated.schema.find((column) => column.name === 'embedding').id;
  const hits = await updated.searchVector(fieldId, [8, 1, 0], { k: 1 });
  assert.equal(hits.get(0).id, 8n);
  console.log(
    'The interrupted append left six rows visible. One retry published version 2 with twelve rows.',
  );

  // Use the same receipt for footer and batch reads, even as the latest report advances.
  const key = 'matches.arrow';
  const meta = await op.write(key, tableToIPC(hits, 'file'));
  const receipt = JSON.parse(JSON.stringify(op.snapshot(key, meta)));
  const later = await updated.searchVector(fieldId, [11, 1, 0], { k: 1 });
  await op.write(key, tableToIPC(later, 'file'));
  const report = await openIPCFileAsync(op.openSnapshot(receipt));
  const current = await openIPCFileAsync(await op.openRangeSource(key));
  assert.equal((await report.readBatch(0)).get(0).id, 8n);
  assert.equal((await current.readBatch(0)).get(0).id, 11n);
  console.log('Arrow range reads recovered the saved match 8 and the current match 11.');
} finally {
  await op.close();
  await rm(dir, { recursive: true, force: true });
}
