import assert from 'node:assert/strict';
import { InMemoryRegistryStore, SchemaRegistryService } from 'schema-registry-kafka/server';
import { decodeConfluentFrame, encodeConfluentFrame, SchemaRegistrySerde } from 'schema-registry-kafka/serde';

const subject = 'payments-value';
const registry = new SchemaRegistryService({ store: new InMemoryRegistryStore() });
const serde = new SchemaRegistrySerde({
  registerSchema: registry.register.bind(registry),
  getVersion: registry.getVersion.bind(registry),
  getSchemaById: (id, options) => registry.getSchema(id, options?.subject),
});

function orderSchema(version) {
  return {
    schemaType: 'PROTOBUF',
    schema: `syntax = "proto3";
      package shop;
      message Order {
        uint64 order_id = 1;
        string status = 2;
        oneof payment {
          string card = 3;
          ${version === 2 ? 'string wallet = 4;' : ''}
        }
        ${version === 2 ? 'uint64 receipt_id = 5;' : ''}
      }`,
  };
}

try {
  const v1 = await registry.register(subject, orderSchema(1));
  const v2 = await registry.register(subject, orderSchema(2));
  assert.deepEqual([v1.version, v2.version], [1, 2]);
  assert.notEqual(v1.id, v2.id);

  const order = { orderId: 9007199254740993n, status: 'pending', receiptId: 18446744073709551615n };
  const card = { case: 'card', value: 'card-17' };
  const wallet = { case: 'wallet', value: 'wallet-42' };

  for (const [first, last] of [[wallet, card], [card, wallet]]) {
    // Protobuf merges concatenated payloads. Only the last payment case wins.
    const base = decodeConfluentFrame(await serde.encodeVersion(subject, 2, { ...order, payment: first }), true);
    const update = decodeConfluentFrame(await serde.encodeVersion(subject, 2, { payment: last }), true);
    assert.deepEqual([base.schemaId, update.schemaId], [v2.id, v2.id]);
    assert.deepEqual(base.indexes, update.indexes);
    const merged = encodeConfluentFrame(base.schemaId, Buffer.concat([base.payload, update.payload]), base.indexes);
    assert.deepEqual((await serde.decode(merged)).value, { ...order, payment: last });

    // The older service sees the card in either order. Edit the decoded object
    // directly so its unknown wire fields travel with the status update.
    const legacy = await serde.decode(merged, { reader: { subject, version: 1 } });
    assert.equal(legacy.schemaId, v2.id);
    assert.deepEqual(legacy.reader, { subject, version: 1, id: v1.id });
    assert.deepEqual(legacy.value, { orderId: order.orderId, status: 'pending', payment: card });
    legacy.value.status = 'paid';
    const forwarded = await serde.encodeVersion(subject, 1, legacy.value);

    const result = await serde.decode(forwarded, { reader: { subject, version: 2 } });
    assert.deepEqual(result, {
      schemaId: v1.id, schemaType: 'PROTOBUF', messageName: 'shop.Order',
      reader: { subject, version: 2, id: v2.id },
      value: { ...order, status: 'paid', payment: last },
    });
    console.log(`Protobuf v2 → v1 → v2    ${first.case} then ${last.case}, paid by ${result.value.payment.case}`);
  }
} finally {
  await registry.close();
}
