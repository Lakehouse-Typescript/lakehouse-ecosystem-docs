import assert from 'node:assert/strict';
import { tableFromArrays, tableFromIPC, tableToIPC } from 'arrow-typescript';
import { compileAvroDatum } from 'avro-type';
import { compileProtoFiles, parseProto } from 'buffers-protocol/compiler';
import { createMessage, decodeMessage, encodeMessage } from 'buffers-protocol/runtime';

// Include an ID that rounds to a different integer when converted to Number.
const expected = [-9223372036854775808n, 9007199254740993n, 9223372036854775807n];
const table = tableFromArrays({ id: BigInt64Array.of(-9n, ...expected, 1n) });
const column = tableFromIPC(tableToIPC(table)).slice(1, -1).getChild('id').compact();
const bytes = column.buffers[1];
const values = new BigInt64Array(bytes.buffer, bytes.byteOffset, column.length);
assert.deepEqual([...values], expected);

const datum = compileAvroDatum({ type: 'array', items: 'long' });
const ids = datum.decode(datum.encode(values));
assert.deepEqual(ids, expected);

const schema = compileProtoFiles([
  parseProto('syntax = "proto3"; message Item { repeated int64 ids = 1; }', 'ids.proto'),
]);
const message = createMessage(schema, 'Item', { ids });
const wire = encodeMessage(schema, 'Item', message);
assert.deepEqual(decodeMessage(schema, 'Item', wire).ids, expected);
console.log('PASS Arrow IPC, Avro and Protobuf preserve sliced signed 64-bit identifiers');
