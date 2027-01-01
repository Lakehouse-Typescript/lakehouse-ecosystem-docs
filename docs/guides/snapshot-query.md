---
title: "Reopen a saved S3 report"
description: "Join the same Parquet and Arrow object versions after a storage restart with OpenDAL, S3 and Lakehouse MCP."
---

# Reopen a saved S3 report

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Yesterday’s first order came from Oslo for 12. Today the two source objects
say Rome and 99. A worker needs yesterday’s figures to reproduce the report.
It can save two small JSON receipts when the files are published and use
those receipts again after a restart.

## Run the report

Use Node.js 24.15 or later, npm and Bash. The
[example](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/tree/main/examples/snapshot-query)
uses sibling checkouts of `arrow-typescript`, `parquet-typescript`, `s3-typescript`,
`opendal-typescript` and `lakehouse-mcp`. Install each checkout’s development
dependencies first. From the documentation checkout, run the helper.

```sh
./examples/snapshot-query/run-local.sh
```

The helper builds and installs the local packages in a temporary directory.
The program starts a loopback S3 endpoint, writes both objects, replaces them
and closes the store. It then reopens the same directory with a fresh endpoint
and runs the join twice, switching the local and remote readers.

| Order ID | City | Amount |
| --- | --- | ---: |
| 9007199254740993 | Oslo | 12 |
| 9007199254740994 | `null` | 37 |
| 9007199254740995 | 東京 | 20 |

## Pass a revision between workers

Turn on bucket versioning and retain the selected revisions for the lifetime
of the report. Capture each revision directly from the write result. The two
writers agree on the bucket and the root prefix.

```js
import { objectBody } from 's3-typescript';
import { createSnapshotReader } from 's3-typescript/storage';

const local = createSnapshotReader(store, { bucket, root });
const placesRef = remote.snapshot(path, await remote.write(path, parquetBytes));
const ordersRef = local.snapshot(await store.putObject(address, objectBody(arrowBytes)));
const saved = JSON.stringify({ placesRef, ordersRef });
```

The receipt holds the storage root, relative path, size, version and ETag.
Each worker configures its own endpoint and credentials. For mutable object
versions, a strong ETag lets the reader detect a replacement of the same size.

## Project the columns the report uses

The OpenDAL operator opens the embedded writer’s Arrow stream. The embedded
reader opens the Parquet object written over S3. Give the MCP server these
two named datasets so the client can select them by name.

```js
import { snapshotDataset } from 'lakehouse-mcp';

const { placesRef, ordersRef } = JSON.parse(saved);
const datasets = [
  snapshotDataset('orders', 'arrow', remote, [ordersRef]),
  snapshotDataset('places', 'parquet', local, [placesRef]),
];
```

Call `query_dataset` with `dataset: 'orders'`, `secondDataset: { dataset: 'places' }`
and `output: 'arrow'`. The returned IPC stream preserves the 64-bit IDs and
the missing city.

```sql
SELECT a.id, b.city, a.amount
FROM lakehouse_table a
JOIN lakehouse_second b ON a.id = b.id
ORDER BY a.id
```

The Arrow stream contains a two-million-byte notes field. The example runs
with a 1 MiB working memory budget, checks every remote range against the
selected version and ETag, and prints the bytes requested. The reader counts
rows from the headers, reuses them for the scan and fetches the ID and amount
buffers. The program checks that the Arrow requests together use under 8 KiB.
