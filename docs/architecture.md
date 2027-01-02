---
title: "How TypeScript data packages share schemas and values"
description: "Compare how the Lakehouse TypeScript libraries represent table schemas, values, storage, and streaming data across package boundaries."
---

# Shared contracts across packages

On this page

- [Current data shapes](#current-data-shapes)
- [Decisions for a shared data model](#decisions-for-a-shared-data-model)
- [Target cross-package value conventions](#target-cross-package-value-conventions)
- [Read files and query results](#read-files-and-query-results)
- [Target storage, errors, and streaming conventions](#target-storage-errors-and-streaming-conventions)
- [Architecture workstreams](#architecture-workstreams)

The packages keep format-specific schemas authoritative and expose APIs suited
to their work. Shared adapters can make values, IO, errors, and cancellation
easier to move between those APIs while preserving each format's metadata.

## Current data shapes

| Area | Current shape | Source examples |
| --- | --- | --- |
| Schema-aware row APIs | Named objects, often with schema-derived TypeScript row types. | [`iceberg-typescript`](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/src/metadata/schema/define-schema.ts), [`delta-typescript`](https://github.com/Lakehouse-Typescript/delta-lake/blob/main/src/schema-builder.ts), [`parquet-typescript`](https://github.com/Lakehouse-Typescript/parquet-typescript/blob/main/src/rows/index.ts) |
| SQL results | Positional `SqlRow` values with explicit decimal and timestamp value objects. | [`iceberg-sql`](https://github.com/Lakehouse-Typescript/iceberg-sql/blob/main/src/values/values-core.ts), [`spark-sql`](https://github.com/Lakehouse-Typescript/spark-sql/blob/main/src/values/values-core.ts) |
| Columnar interchange | Arrow `Schema` and `RecordBatch` values. | [`arrow-flight`](https://github.com/Lakehouse-Typescript/arrow-flight/blob/main/src/flight/ipc.ts) |
| Streaming records | Generic values paired with event timestamps in milliseconds. | [`flink-typescript`](https://github.com/Lakehouse-Typescript/flink-typescript/blob/main/src/stream/types.ts) |
| File access | Shared byte ranges with format-specific readers and storage adapters. | [`iceberg-typescript`](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/src/io/files/file-io.ts), [`delta-typescript`](https://github.com/Lakehouse-Typescript/delta-lake/blob/main/src/storage.ts), [`parquet-typescript`](https://github.com/Lakehouse-Typescript/parquet-typescript/blob/main/src/io/range-file.ts) |

Several core values already share useful conventions: signed 64-bit table
values use `bigint`, SQL NULL uses `null`, and typed row APIs preserve schema
nullability. Decimal and timestamp APIs also preserve exact values, with
representations selected to fit the source format and runtime.

## Decisions for a shared data model

Three implementation shapes are available. Scores are engineering judgments
from the current package boundaries; 100 is the strongest fit for that
criterion.

| Approach | Exactness | Format fidelity | Migration effort | Overall fit |
| --- | ---: | ---: | ---: | ---: |
| Typed JavaScript values plus schema adapters | 92 | 96 | 82 | **92** |
| Arrow-first columnar model | 98 | 84 | 58 | **78** |
| Fully tagged format-neutral value tree | 100 | 88 | 42 | **64** |

The selected local direction is typed JavaScript values with schema adapters.
It keeps readable row APIs, maps large integers to `bigint`, represents
decimals with an exact coefficient and scale, and preserves timestamp unit and
timezone metadata at format boundaries. Arrow remains the columnar exchange
format, and each file format keeps its own schema as the source of truth.

## Target cross-package value conventions

Adapters follow these conventions when moving values between packages:

| Value | Cross-package convention | Boundary rule |
| --- | --- | --- |
| Rows | Named JavaScript objects whose keys follow the source schema. | Keep field order and field identity in the schema adapter. |
| Large integers | `bigint`. | Convert to `number` only when the target range is safe and the caller chooses that conversion. |
| Decimals | Exact coefficient (`bigint`) plus scale. | Preserve precision and scale; use decimal strings for JSON transport. |
| Timestamps | Integer epoch value plus explicit unit (`ms`, `us`, or `ns`). | Keep timestamp versus timestamptz semantics and timezone metadata in the schema adapter. |
| Nulls | JavaScript `null`. | Represent SQL and table NULL with `null`. Reserve `undefined` for omitted optional properties. |
| Columnar data | Apache Arrow `Schema` and `RecordBatch`. | Convert to row objects only at row-oriented API boundaries. |

Adapters remain explicit about conversions that can lose precision. A schema
adapter carries field IDs, requiredness, nested types, decimal precision and
scale, timestamp semantics, and format-specific metadata alongside values.

## Read files and query results

Arrow IPC, Avro and Parquet can read from the same small object. Its size,
offsets and lengths are safe integers in bytes. Return exactly `length` bytes
from an absolute `offset`, either directly or in a promise. Keep those bytes
stable while the reader uses them.

```ts
function source(bytes: Uint8Array) {
  return {
    size: bytes.byteLength,
    readRange(offset: number, length: number, signal?: AbortSignal) {
      signal?.throwIfAborted()
      return bytes.subarray(offset, offset + length)
    },
  }
}
```

Each reader accepts a `Uint8Array`, an `ArrayBuffer` or the `RangeSource`
type exported by its own package. For a file on disk or in an object store,
use one of these adapters and pass it directly to the reader.

| Storage | Source | Lifetime |
| --- | --- | --- |
| `opendal-typescript` | `await operator.openRangeSource(path)` | Keep the operator open and the file stable. Versioned stores can pin a version. |
| `iceberg-typescript/storage` | `await openRangeSource(localFileIO, path)` | The caller owns the FileIO. Keep the location stable while reading. |
| `hadoop-typescript/common/fs` | `input.asRangeSource()` | Keep `input` open. The sequential cursor stays in place. |
| `s3-typescript/storage` | `await openRangeSource(store, { bucket, key })` | The source pins a snapshot. Use `await using` or `await source.close()`. |

Pass `source(bytes)` and `{ signal }` to the reader for your file.

| Format | Package | Reader | Result |
| --- | --- | --- | --- |
| Arrow IPC file | `arrow-typescript` | `await openIPCFileAsync(source(bytes), { signal })` | Read batches by index with `await file.readBatch(index)`. |
| Avro object container | `avro-type` | `streamAvro(source(bytes), { signal })` | Iterate decoded values with `for await`. |
| Parquet | `parquet-typescript` | `streamParquet(source(bytes), { signal })` | Iterate rows with `for await`. |

[Connect independent packages](/guides/independent-packages) shows how Beam, Daft
and Deequ read Parquet through the same source, and how pandas and Daft use
the ordered columns returned by a SQL query.

Both `iceberg-sql` and `spark-sql` export `namedRows`. Import it from the
same package as your session. Give each column a unique alias. The iterator
keeps each SQL value intact, including `bigint`, `null` and decimal values.

```ts
import { namedRows, SqlSession } from 'iceberg-sql'

const session = new SqlSession()
const result = await session.stream('SELECT CAST(9007199254740993 AS BIGINT) AS id')
for await (const row of namedRows(result)) {
  console.log(row.id) // 9007199254740993n
}
```

Use the same loop with `await session.query(sql)` for collected results or
`await session.streamBatches(sql)` for column batches. Pass `{ signal }`
to both the query and `namedRows` to stop between rows inside a batch.

### From SQL batches to Parquet

This example keeps each 64-bit order ID exact through the write and read.
The example collects two rows for the synchronous writer. Larger pipelines
can process one bounded batch at a time.

```js
import { SqlSession, namedRows } from 'spark-sql'
import { streamParquet, writeParquet } from 'parquet-typescript'

const session = new SqlSession()
const result = await session.streamBatches(
  'SELECT CAST(9007199254740993 AS BIGINT) AS id UNION ALL SELECT CAST(7 AS BIGINT)',
)
const rows = await Array.fromAsync(namedRows(result))
const bytes = writeParquet([{ name: 'id', type: 'long', required: true }], rows)
for await (const row of streamParquet(bytes)) console.log(row.id)
```

The [storage round trip](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/scripts/check-storage-roundtrip.mjs)
runs both SQL engines, reads Arrow, Avro and Parquet through all three adapters,
and checks the final Iceberg rows.

<a id="handle-a-known-failure"></a>

### Identify errors by code

Import a guard alongside its public class or from the package's `/errors`
entry point. A guard checks the class. Optional values narrow the package's
own code, SQLSTATE or HTTP status.

```ts
import { isSqlError } from 'iceberg-sql/errors'

function describe(error: unknown) {
  if (isSqlError(error, 'TABLE_NOT_FOUND', 'CATALOG_NOT_FOUND')) {
    return error.sqlCode
  }
  throw error
}
```

Use the guard from the package that raised the error. For values that cross
a worker or bundle boundary, use a code reader such as `getSqlErrorCode`
when available.

## Target storage, errors, and streaming conventions

Package adapters use these structural expectations at integration boundaries:

| Area | Local convention |
| --- | --- |
| Storage | Format readers use safe integer byte offsets and lengths. Storage adapters using `bigint` check that each offset fits before conversion. Writes and deletes identify one URI. Listing is prefix-based. Format adapters retain format-specific commit and atomicity rules. |
| Errors | Preserve the native error code, SQLSTATE or HTTP status and the original `cause`. Retry adapters classify transient service and network failures by code or status. |
| Cancellation | Accept `AbortSignal` for cancellable work and propagate its reason through nested operations. |
| Streaming | Use `AsyncIterable` for pull-based streams. Close owned cursors on early exit and preserve the original read error if cleanup also fails. |
| Resource ownership | Use `using` for synchronous cleanup and `await using` for asynchronous cleanup. Both delegate to the resource's existing cleanup method. The caller retains ownership of borrowed resources. |

The local `lakehouse-kafka` retry adapter applies error classification and
cancellation to Iceberg and Delta destinations. Package adapters remain the
place to translate storage, protocol, and engine-specific errors while keeping
independent npm packages installable.

## Architecture workstreams

| Workstream | Shared outcome |
| --- | --- |
| Rows and schemas | Common row adapters and a schema view that retain field IDs, nullability, nested types, and format metadata. |
| Decimal, timestamp, BigInt, and null | Exact values and explicit conversions at package boundaries. |
| Storage and filesystems | A small shared range/read/write contract with adapters for local and cloud stores. |
| Errors and retries | Stable cross-package codes, retryability, and consistent conflict handling. |
| Cancellation and streaming | `AbortSignal` and async iteration behavior that composes across clients and sinks. |
| Columnar execution | Reuse Arrow batches where a columnar boundary improves scans and interchange. |
| Local development | One reproducible environment for brokers, catalogs, engines, and consumer workflows. |
| Ecosystem install | Evaluate an optional convenience package after the core package boundaries settle. |

The [compatibility matrix](/compatibility) records the independent clients and
fresh npm consumer workflows that can provide evidence as these contracts
evolve.
