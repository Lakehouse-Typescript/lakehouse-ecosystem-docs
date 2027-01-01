---
title: "Replay orders across schema versions"
description: "Upgrade Avro events with Camel, replay Kafka into Delta and embedded Cassandra, and forward new Protobuf fields through an older service."
---

# Replay orders across schema versions

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Two producers update order `9007199254740993`. The first calls its customer
`buyer`. The second calls it `customer` and supplies a currency. One Kafka
consumer needs to keep the full history and serve the latest order by ID.

With version 2 as the reader, both events have the same shape. Delta also
records the writer ID that arrived with each event.

| Event | Delta history | Cassandra after replay |
| --- | --- | --- |
| v1, `buyer: Zulu` | Zulu, EUR from the reader default | |
| v2, `customer: Alpha` | Alpha, USD | Alpha, USD |
| Kafka tombstone | Checkpoint advances | Alpha, USD |

## Run all three examples

Use Node.js 22.24 or later, Bash and npm. Place the docs beside the nine
checkouts listed in `examples/evolving-orders/run-local.sh` and install their
development dependencies. From the docs checkout, run

```sh
./examples/evolving-orders/run-local.sh
```

The script builds and packs the sibling projects, installs the archives
together in a temporary directory and runs the examples. The broker and
registry listen on loopback. The examples clean up their temporary storage.

## Recover a partial write

In `destinations.mjs`, Cassandra starts one column behind. Delta stores both
events and advances to offset 3. Cassandra keeps its initial checkpoint. The
example adds the currency column, reopens both stores and retries the batch.

The retry writes the pending Cassandra updates in offset order. A second
restart and replay returns offset 3 with zero decoding work. The order ID
stays exact as a JavaScript `bigint`.

```ts
const reader = { subject: 'orders-value', version: 2 };
const project = schemaRegistryMapper(serde, { reader });
const sink = new KafkaLakehouseSink(source, [
  { adapter: history, mapRecord: project(({ value, schemaId }) => ({
    ...parseOrder(value), writer: schemaId,
  })) },
  { adapter: latest, mapRecord: project(({ value }) => parseOrder(value)) },
]);
```

Here `parseOrder` is the application's row validator. Reusing the same
`project` factory shares a decode across destinations for each pending record.
Treat its result as read-only. Each destination commits independently. Kafka
can advance through the positions confirmed by both.

## Restart the broker

In `broker.mjs`, Camel reads each event through a pinned reader and writes a
version 2 frame. The exchange retains the original schema ID. The two sinks
receive the normalized frame.

```ts
const reader = { subject: 'orders-value', version: 2 };
const format = schemaRegistry(serde, { ...reader, reader });
camel.from<Uint8Array | null>('direct:upgrade').unmarshal(format).marshal(format);
```

After the broker restarts, the consumer resumes at 3 and writes order C.
A malformed frame at offset 4 stops the group, Delta and Cassandra at 4.
The malformed event and the following valid order remain available for replay.

[Query the recovered Kafka batch](/guides/portable-orders#query-the-recovered-kafka-batch)
to compare the committed events with Cassandra using Velox and DataFusion.

## Forward a payment through an older service

In `payments.mjs`, a version 2 order contains a card and a wallet on the wire.
The last case wins. A version 1 service recognizes the card, changes only
`status` and forwards the message. Reading it again as version 2 recovers the
receipt ID and the winning payment in either order.

Edit the decoded object in place or use a Protobuf-aware clone to keep
unknown fields. Use a schema that declares every payment option when changing
the payment itself.
