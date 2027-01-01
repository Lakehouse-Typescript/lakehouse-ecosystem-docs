import assert from 'node:assert/strict';
import { isIPCReadLimitError, openIPCFileAsync, tableFromArrays, tableToIPC } from 'arrow-typescript';
import { isAvroReadLimitError, streamAvro, writeAvro } from 'avro-type';
import { isParquetReadLimitError, streamParquet, writeParquet } from 'parquet-typescript';

const id = 9007199254740993n;
const arrow = tableToIPC(tableFromArrays({ id: BigInt64Array.of(id) }), 'file');
const avro = writeAvro('long', [id]);
const parquet = writeParquet([{ name: 'id', type: 'long', required: true }], [{ id }]);

const readers = [
  {
    bytes: arrow,
    async read(source, options) {
      const file = await openIPCFileAsync(source, options);
      return (await file.readBatch(0)).toArray();
    },
    ceiling: { maxMetadataBytes: 1 }, matches: isIPCReadLimitError, limitName: 'maxMetadataBytes',
  },
  {
    bytes: avro,
    async read(source, options) {
      const values = await Array.fromAsync(streamAvro(source, options));
      return values.map(id => ({ id }));
    },
    ceiling: { maxHeaderBytes: 1 }, matches: isAvroReadLimitError, limitName: 'maxHeaderBytes',
  },
  {
    bytes: parquet,
    read: (source, options) => Array.fromAsync(streamParquet(source, options)),
    ceiling: { readLimits: { parquetFooterBytes: 1 } },
    matches: isParquetReadLimitError, limitName: 'parquetFooterBytes',
  },
];

for (const { bytes, read } of readers) {
  const controller = new AbortController();
  const reason = new Error('preview stopped');
  const interrupted = {
    size: bytes.length,
    async readRange() {
      controller.abort(reason);
      throw new Error('transport closed');
    },
  };
  await assert.rejects(read(interrupted, { signal: controller.signal }), error => error === reason);
  const short = {
    size: bytes.length,
    readRange(offset, length) {
      return bytes.subarray(offset, offset + length - 1);
    },
  };
  await assert.rejects(read(short, {}));

  for (const input of [bytes, Uint8Array.from(bytes).buffer]) {
    assert.deepEqual(await read(input, {}), [{ id }]);
  }
  for (const asyncRead of [false, true]) {
    const controller = new AbortController();
    const { signal } = controller;
    let reads = 0;
    const source = {
      size: bytes.byteLength,
      readRange(offset, length, requestSignal) {
        reads++;
        requestSignal.throwIfAborted();
        assert.ok(Number.isSafeInteger(offset) && offset >= 0);
        assert.ok(Number.isSafeInteger(length) && length >= 0 && offset + length <= this.size);
        const view = bytes.subarray(offset, offset + length);
        return asyncRead ? Promise.resolve(view) : view;
      },
    };
    assert.deepEqual(await read(source, { signal }), [{ id }]);
    assert.ok(reads > 0);
    const completed = reads;
    const reason = new Error('Preview complete');
    controller.abort(reason);
    await assert.rejects(read(source, { signal }), error => error === reason);
    assert.equal(reads, completed);
  }
}
console.log('PASS Arrow, Avro and Parquet range reads, exact integers and cancellation');

for (const { bytes, read, ceiling, matches, limitName } of readers) {
  await assert.rejects(read(bytes, ceiling), error => {
    assert.ok(matches(error));
    assert.equal(error.limitName, limitName);
    assert.equal(error.unit, 'bytes');
    assert.equal(error.limit, 1);
    assert.ok(error.actual > error.limit);
    return true;
  });
}
console.log('PASS Arrow, Avro and Parquet identify the byte budget that stopped a read');
