---
title: "Replay a shipment export"
description: "Give Airflow workers a versioned S3 receipt for a Daft Arrow stream, then recover a Doris load and a Lance vector index."
---

# Replay a shipment export

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

At the daily close, one worker exports shipments for a warehouse report and a
similarity search. Another job replaces `exports/latest.arrows` before either
reader starts. The report and the index still need the first five shipments.

Save the version returned by the upload. Give each reader that receipt and
use it again on retry. Both workers can now reopen the original bytes while
the next run writes to the same key.

## Run both examples

Use Bash, npm and a Node.js build supported by the S3 server. The server uses
SQLite with the concurrent WAL fix. Supported versions include Node.js 22
from 22.22.3, Node.js 24 from 24.15.0 and Node.js 25.8.1 or later.
Place the sibling checkouts listed
in `examples/shipment-replay/run-local.sh` beside the docs and install their
development dependencies. The helper builds the packages and installs them
together in a temporary directory.

```sh
cd examples/shipment-replay
./run-local.sh
```

The first program runs a local Airflow DAG with SQLite task metadata, a
versioned S3 server and a Doris HTTP server on loopback. It creates temporary
local credentials and removes the storage directories on exit.

```text
Daft wrote three batches. Both readers used the original S3 version after replacement.
Doris attempts [ 'Success', 'Label Already Exists' ]
Lance reopened the index at version 2 and reused it on retry.
Verified in Lance and Doris { id: '9007199254740995', distance: 0, rows: 5, fee: '-23.0001' }
```

## Publish a stream and keep its receipt

In `shipments.mjs`, Daft reads a lazy row source. The schema declares a 64-bit
shipment ID, a scale-four decimal, a nullable city, a list of Float32
coordinates and a UTC timestamp with microsecond precision. Explicit types
keep every batch consistent, including a batch that contains only nulls
for one field.

```ts
import { fromS3Client } from 'opendal-typescript/s3';
import { S3Hook } from 'airflow-typescript-provider-s3';

const hook = new S3Hook();
try {
  const storage = fromS3Client(await hook.getConnection(), { bucket: 'daily-shipments' });
  try {
    const bytes = shipments(firstId).toArrowStream({ schema: columns, batchSize: 2, signal });
    const saved = await storage.writeStream('exports/latest.arrows', bytes, {
      contentType: 'application/vnd.apache.arrow.stream',
      signal,
    });
    return storage.snapshot('exports/latest.arrows', saved);
  } finally {
    await storage.close();
  }
} finally {
  await hook.close();
}
```

The hook owns the S3 client. OpenDAL uses its endpoint, connection pool and
credential provider. The snapshot contains the store, path, size, version
and ETag. It fits in a small Airflow XCom value. Use the metadata from the
write so the receipt still identifies the export if a second job wins the
next write.

Enable bucket versioning to keep old revisions available. With mutable keys,
a strong ETag lets the reader detect replacement and request a fresh export.

## Retry both destinations

The example deliberately advances the key before the two downstream tasks
start. Each task opens a new connection and calls
`storage.openSnapshot(xcom.pull('publish'), { signal })`. Iterating that
source starts a new read of the selected revision.

| Destination | First attempt | Retry |
| --- | --- | --- |
| Doris | Send the stream as the HTTP request body and interrupt the worker after the commit. | Reuse the label for the same receipt, check `FINISHED` and verify five rows in a duplicate-key table. |
| Lance | Write one dataset version for three batches, then publish an IVF Flat index as version 2. | Reopen the index in the directory for this receipt and verify version 2 again. |

The program derives the load label and dataset directory from the same
object identity. The stores commit independently. Give workers access to the
same durable Lance storage for retries. Keep the S3 version and Doris load
label for the full replay window.

Use `application/vnd.apache.arrow.stream` and an uncompressed HTTP envelope
for incremental Stream Load. IPC files and outer gzip or deflate bodies use
the buffered path. Set the HTTP byte limit to cover the complete request.
Lance stages files as batches arrive and publishes one manifest at the end.
Choose a batch size that produces useful fragment sizes for the workload.

## Check an interrupted append

The second program, `recovery.mjs`, passes Daft record batches directly to
Lance. An interrupted append leaves version 1 with six rows. Reopening and
retrying publishes version 2 with twelve rows.

```ts
const batches = frame(7).intoArrowBatches({ schema: layout, batchSize: 2 });
const updated = await appendLanceDataset(storage, batches, {
  vectorDimensions: { embedding: 3 },
});
```

Finally it saves the nearest match as an Arrow IPC file, replaces that file
and reopens the old receipt with `openIPCFileAsync`. The Arrow reader fetches
the footer and selected batch through `readRange`. The saved report finds
shipment 8, while the current report finds shipment 11.

For a workflow using a shared file, see [Search one ledger export](/guides/ledger-search).
