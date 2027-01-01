---
title: "Resume an order sync"
description: "Capture SQLite changes with Debezium, write Arrow with SeaTunnel and Beam, then resume an Airbyte sync from an OpenDAL receipt."
---

# Resume an order sync

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

A shop creates two orders, adjusts one amount and deletes the other order.
The destination receives the final bytes of the second file just as its
connection drops. Which rows should it keep?

The first file and its checkpoint are already committed. Airbyte reads the
second file again. One order remains, with ID `9007199254740993`, amount
`-23.0001`, a null city and a timestamp one microsecond before the Unix epoch.

## Run the example

Use Node.js 22.24, 24.16 or 26.2, Bash and npm. Place the six sibling checkouts
listed in the helper alongside the docs and install their development
dependencies. From the docs checkout, run

```sh
./examples/order-changes/run-local.sh
```

The helper builds the current packages and installs their archives together
in a temporary directory. The example uses local SQLite databases and an
in-memory OpenDAL operator. It checks the contents after each restart.

## Follow one transaction

| Step | What the reader sees | What advances |
| --- | --- | --- |
| Debezium captures the two inserts | Two `INSERT` images | SeaTunnel publishes the file for offsets 1 through 2. Debezium saves offset 2. |
| Debezium captures the update and delete | `UPDATE_BEFORE`, `UPDATE_AFTER` and `DELETE` | A simulated interruption after publication keeps the source at offset 2. Retrying replaces just the second file and saves offset 4. |
| Beam prepares the current-state feed | Two inserts, one new value and one delete | Each complete stream becomes a new output file. A failed rewrite leaves the earlier output intact. |
| OpenDAL hands off the files | Two JSON receipts with object paths, sizes and ETags | Airbyte opens each listed revision on demand. |
| Airbyte reads the second file | Both rows arrive before the connection fails | SQLite rolls back both writes. The saved state still covers just the first file. |
| Airbyte resumes | Two rows on the first restart and zero on the next | SQLite commits the new value, the delete and the checkpoint together. |

## Keep the source and destination aligned

In `examples/order-changes/capture.mjs`, the embedded engine calls
`relationalChangeConsumer` with a single table topic. The writer maps each
row image to a SeaTunnel `Change`. The `_change` column travels in Arrow
alongside the data. SeaTunnel writes Int64 IDs, Decimal(20,4) values and
microsecond UTC timestamps.

The example fixes the log batch size at two and replays the same four
operations. The file names identify those stable offset intervals. For a
continuously changing log, persist the chosen boundaries or key the
destination by the original source position and row kind. A source
transaction can span several files.

In `examples/order-changes/orders.mjs`, Beam keeps the original schema and
filters out the old update image. A history table can keep both images.
The Airbyte reader accepts the original storage receipts directly.

```ts
import { FileBasedSource, snapshotFileReader } from 'airbyte-typescript/connectors/file-based';

const reader = snapshotFileReader(storage, files);
const source = new FileBasedSource({ reader });
```

The example stores rows and the corresponding Airbyte state in the same
SQLite transaction. It uses an upsert for inserts and new values, plus a
keyed delete. Each sink has its own commit boundary. Retain each object
revision through the retry window.

Airbyte sorts files by modification time and then by URI. This example uses
a common timestamp and pads each log position to 19 digits so the URI sort
follows source order. It supplies the receipts in reverse order and checks
that a fresh sync and a resumed sync produce exactly the same table.

For another handoff, [replay a shipment export](/guides/shipment-replay)
into both a warehouse and a vector index.

## Read two columns from a saved version

The second program, `projection.mjs`, writes a file with a 1 MiB attachment,
saves the receipt, and replaces the key with another file of the same size.
Beam and Airbyte request only the ID and amount from the original version.
They read 624 and 630 bytes respectively from the 1,049,530-byte file with
the example packages. Airbyte reads zero object bytes on a repeat sync.
Supplying the replacement receipt picks up the new ID, even when both
receipts share the same path and omit the modification time.
