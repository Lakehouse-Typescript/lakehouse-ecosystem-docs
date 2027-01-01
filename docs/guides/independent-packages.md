---
title: "Connect independent TypeScript packages"
description: "Use byte ranges, query results and row iterators to connect local builds. Check a shared Delta feed through a Lakeflow restart."
---

# Connect independent packages

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Choose a workflow and build the packages in its row. Each package has its own
install, build and release. The examples use public imports from local npm archives.

| What to try | Archives to supply to the local checker |
| --- | --- |
| [Read a file by range](#read-a-file-by-range) | `opendal-typescript`, `parquet-typescript`. Add any of `arrow-typescript`, `avro-type`, `beam-typescript`, `daft-typescript` and `deequ-typescript` to exercise their readers. |
| [Keep query columns](#keep-query-columns) | Choose `pandas-typescript` or `daft-typescript` and at least one of `duckdb-typescript`, `doris-typescript`, `greptime-db`, `spark-sql` and `iceberg-sql`. Add `sqlglot-typescript` for PostgreSQL casts in the first three engines. |
| [Pass rows between stages](#pass-rows-between-stages) | `lakeflow`, `beam-typescript`, `daft-typescript`, `camel-typescript`, `chronon-typescript` |
| [Resume a shared table](#resume-a-shared-table) | `opensharing-typescript`, `lakeflow`, `delta-typescript`, `iceberg-typescript` |
| [Check governed metrics](#check-governed-metrics) | `unity-catalog`, `delta-typescript`, `daft-typescript`, `duckdb-typescript`, `ossie-typescript`, `pandas-typescript` |
| [Calculate unit prices](#calculate-unit-prices) | `sympy-typescript`, `numpy-typescript`, `scipy-typescript`, `pytorch-typescript`, `pandas-typescript`, `sklearn-typescript` |
| [Train on columns](#train-on-columns) | `arrow-typescript`, `datafusion-typescript`, `xgboost-typescript`, `datasketches` |
| [Check CSV data](#check-csv-data) | `luovell-typescript`, `ray-typescript`, `optima-typescript`, `deequ-typescript` |
| [Keep 64-bit identifiers](#keep-64-bit-identifiers) | `arrow-typescript`, `avro-type`, `buffers-protocol` |
| [Cache database rows](#cache-database-rows) | `mysql-database-typescript`, `mysql-protocol`, `redis-platform` |
| [Stream a chat response](#stream-a-chat-response) | `ollama-typescript`, `langchain-typescript`, `litellm-typescript`, `vllm-typescript` |
| [Exchange RGBA frames](#exchange-rgba-frames) | `blender-typescript`, `skia-typescript`, `opencv-typescript`, `imagemagick-typescript`, `ffmpeg-typescript`. Add `cad-typescript` to start with a solid part. |

## Try local builds

Use Node.js 22.19 or later for the full set. From the documentation checkout,
create a temporary directory and pack the two sibling checkouts for the query
example.

```sh
archives=$(mktemp -d)
for repo in duckdb-typescript pandas-typescript; do
  (cd "../$repo" && npm ci && npm pack --pack-destination "$archives") || exit 1
done
npm run check:packages -- --strict-api --individual "$archives"/*.tgz
```

The checker first installs each archive by itself. It then installs the set
together, verifies a single copy of each supplied package, type-checks the
public calls and runs the matching workflows. For the example above, look
for `PASS duckdb-typescript query results in pandas including empty results`.

Use `--all-types` to check the root and public TypeScript subpaths in each
archive, including wildcard exports such as Kafka protocol modules. The checker
compiles type-only imports for the extra modules. It installs optional SDKs
referenced by the declarations in a separate temporary project. Add `--entry`
for each subpath you also want to load at runtime.

For a local `parquet-typescript` build, supply its companion `arrow-typescript`
archive with `--all-types`. The optional Parquet Arrow adapter imports
`arrow-typescript/geo`. Use an Arrow build that exports this subpath.

```sh
npm run check:packages -- --all-types "$archives"/*.tgz
```

To try the JavaScript snippets, install the selected archives in your own
project with `npm install "$archives"/*.tgz` and save each snippet as an
`.mjs` file. Run it with Node.js.

## Calculate unit prices

Two teas and one coffee cost 11. One tea and two coffees cost 13.
Each row holds the quantities in one bundle, with tea first. Start with
`scipy-typescript` and ordinary arrays.

```js
import { linalg } from 'scipy-typescript'

const bundles = [[2, 1], [1, 2]]
const [tea, coffee] = linalg.solve(bundles, [11, 13])
console.log({ tea, coffee }) // { tea: 3, coffee: 5 }
```

With all six archives, the checker builds the same table with SymPy,
reverses the rows using a NumPy view and supplies the matching totals
as a PyTorch tensor. SciPy's `asMatrix` and `asVector` read those values
in their logical order, so the unit prices stay the same.

The checker also puts the two bundles in a pandas frame and trains a
two-neighbor regressor. Halfway between the bundles, the model predicts
12. You can check the result directly with `1.5 * tea + 1.5 * coffee`.

## Keep 64-bit identifiers

The example slices an Arrow IPC table and sends the selected values through
an Avro array of longs and a Protobuf repeated int64 field. It checks both
signed 64-bit limits and `9007199254740993n` after each decoding step.

### Exchange a PyArrow ledger

Run this example from the documentation checkout with Node.js 22.19 or later,
Python with PyArrow, and build dependencies installed in the sibling
`arrow-typescript`, `ducklake-typescript`, `spark-sql`, `iceberg-sql` and
`trino-typescript` checkouts.

```sh
bash examples/arrow-ledger/run-local.sh
```

Set `PYTHON` to select a virtual environment's interpreter and `WORKSPACE`
to select a directory of sibling checkouts. The script packs the five
libraries and installs the archives with Apache Arrow JS in a temporary
directory. PyArrow writes two record batches to both a file and a stream.

Look for four `PASS` lines. Each reader sends the same three rows through
DuckLake, Spark SQL, Iceberg SQL and Trino. All four preserve adjacent IDs above JavaScript's safe
integer range, a signed 38-digit decimal and nulls. DuckLake, Spark SQL and Iceberg SQL check
that two instants a nanosecond apart remain distinct after reading the
`Asia/Tokyo` timestamp column.

## Check CSV data

Luovell writes four records, including multiline text and large identifiers.
Ray reads the CSV and Optima selects three partitions by identifier. Deequ
then checks the histogram across values from `-1e308` to `1e308`.

## Cache database rows

The local check reads a MySQL row through both the database and the wire
protocol. It uses positional results to preserve repeated labels, then
sends the fields through a Redis pipeline. The unsigned 64-bit identifier,
decimal text and binary data all round-trip exactly.

## Train on columns

Pass an Arrow table or a projected DataFusion record batch to
`new DMatrix(input, { label })`. The local example trains on two Arrow chunks
and a sliced DataFusion batch with the same columns and missing value. Both
models produce the same predictions as plain arrays. A KLL sketch then reads
the predictions and returns the maximum, minimum and median in requested order.

## Stream a chat response

The local example splits a multilingual response into single bytes. Ollama
and LangChain read it directly. A LiteLLM proxy then serves the same response
to vLLM and LangChain. Each client reconstructs `Zürich, 東京` and releases
its response stream after the last record. The example supplies its own
provider and runs entirely on the local machine.

## Exchange RGBA frames

To check a local graphics stack, pack the sibling builds together. The
combined install resolves the Skia and text layout peers from your archives.

```sh
graphics=$(mktemp -d)
for repo in skia-typescript text-layout-typescript filter-effects-typescript pdf-typescript svg-typescript canvas-typescript; do
  (cd "../$repo" && npm pack --pack-destination "$graphics") || exit 1
done
npm run check:packages -- --strict-api --all-types "$graphics"/*.tgz
```

The check compares opaque, translucent and transparent pixels from an SVG
with the Skia image, loads its PNG into an offset Canvas region and reads
the pixels again after a second PNG round trip.

The checker renders a transparent scene with Blender and decodes the PNG
with Skia. OpenCV and ImageMagick exchange pixels through the same
`{ width, height, data }` shape. FFmpeg encodes and decodes a pair of raw
RGBA frames at ten frames per second. The check compares each output byte,
including the colors of fully transparent pixels.

With the CAD archive, the scene starts with a solid box. The checker compares
the mesh before and after the exchange, including its winding and closure.

## Check installed versions

Read the exact installed version directly from the public metadata.

```js
import metadata from 'duckdb-typescript/package.json' with { type: 'json' }
console.log(metadata.name, metadata.version)
```

CommonJS applications can use `require('duckdb-typescript/package.json')`.
For a set of local archives, add `--metadata` to the checker to verify both import styles.

## Update TypeScript callers

When upgrading a group of packages, check the columns, result types and
adapter methods your application uses. These patterns keep the compiler's
view of each value aligned with the data it receives.

| API | How to update a caller |
| --- | --- |
| Spark SQL, Iceberg SQL, Parquet, XTable and Fluss | Include every field you read in the projection. Use `as const` for reusable lists and check fields chosen at runtime. |
| Arrow and LakeTypes | Keep schema fields in order. Use `RecordOf<typeof columns, 'json'>` for LakeTypes JSON output and `RecordOf<typeof columns>` for decoded rows. |
| ClickHouse and Timeplus | Check `result.kind === 'command'` before using `rowsAffected`. Pass a literal Timeplus `rowMode` or narrow each row with `Array.isArray`. |
| Lakebranch | Supply `after` for inserts, `before` for deletes and both rows for updates. |
| Zerobus and Tableflow | Pass a target name from the bus configuration. Include `topic` and `format` in materializer metric labels. |
| Delta on Google Cloud Storage | Keep your SDK client for provider-specific operations. Pass the same client to `GcsStorage` for table operations. |
| Redis and Unity Catalog | Read replies by their input positions. Build grant changes with mutable arrays, then pass the finished arrays as readonly inputs. |

## Read a file by range

OpenDAL provides the file size and reads exact byte ranges. This example
writes one Parquet file, opens it once and reads the same source twice.

```js
import { Operator } from 'opendal-typescript'
import { streamParquet, writeParquet } from 'parquet-typescript'

const store = new Operator('memory')
try {
  const schema = [{ name: 'id', type: 'long', required: true }]
  await store.write('orders.parquet', writeParquet(schema, [{ id: 9007199254740993n }]))
  const source = await store.openRangeSource('orders.parquet')
  for (const pass of [1, 2]) {
    for await (const row of streamParquet(source)) console.log(pass, row.id)
  }
} finally {
  await store.close()
}
```

Both passes print the exact ID. Beam's `readParquet(source)` transform,
Daft's `readParquet(source)` and Deequ's `await fromParquet(source)` accept
that same object. Keep the operator open through the last read. A backend
with version selection can pin a version. Keep the file stable for backends
that rely on modification times or provide size alone.

When a reader reaches a budget, use its error guard and check `limitName`
to find the setting. Arrow, Avro, Iceberg, Parquet and Delta expose the
measurement as `actual`, `limit` and `unit`. The `resource` field supplies
a display label. Internal ceilings and older readers may leave `limitName`
unset. Pass asynchronous Avro record decoders to `streamAvro()` and
synchronous decoders to `readAvro()`.

## Keep query columns

Pass the full query result to the dataframe. The selected names and their
order come from the result columns, including when a filter selects zero rows.

In `iceberg-sql` and `spark-sql`, use SQL `LIMIT` to return a page of rows.
Set `maxResultRows` to raise a limit error when a read exceeds its budget,
including streams, batches and analyzed queries. For the previous full-session
behavior that bounded only `query()`, move that setting to `maxCollectedRows`.
Inspect `session.limits.effective` to see which ceilings apply.

For a sample, pass the result of `session.preview(sql, { limit: 25 })`
directly to `fromQueryResult()`. Its `truncated` flag tells you whether a
26th row was available. Allow that extra row in `maxResultRows`. Use
`session.scalar('SELECT COUNT(*) FROM orders')` for an exact count as a
JavaScript `bigint`.

Each engine supports its own SQL value types. To share a preview across
both, use `satisfies` so TypeScript keeps the specific parameter types.

```ts
import { SqlSession, type QueryPreviewOptions } from 'iceberg-sql'
import { SqlSession as SparkSession, type QueryPreviewOptions as SparkPreviewOptions } from 'spark-sql'

const options = {
  limit: 1, maxResultRows: 2, parameters: [9007199254740993n],
} satisfies QueryPreviewOptions & SparkPreviewOptions

for (const session of [new SqlSession(), new SparkSession()]) {
  const page = await session.preview('SELECT $1 AS id UNION ALL SELECT $1 AS id', options)
  console.log(page.rows, page.truncated) // [[9007199254740993n]], true
}
```

```js
import { DuckDB } from 'duckdb-typescript'
import { fromQueryResult } from 'pandas-typescript'

const db = await DuckDB.open()
try {
  const sql = 'SELECT CAST(9007199254740993 AS BIGINT) AS id, CAST(NULL AS INT) AS note'
  console.log(fromQueryResult(await db.query(sql)).toRecords())
  console.log(fromQueryResult(await db.query(sql + ' WHERE 1 = 0')).columns)
} finally {
  await db.close()
}
```

The first result contains `{ id: 9007199254740993n, note: null }`. The second
has columns `id` and `note`. Daft exports the same `fromQueryResult` function
name and uses `await frame.collect()` to read records. Give each selected
column a unique alias. Both frames use their own type inference. Keep the
original result for SQL type details such as decimal scale.

For positional rows, keep the columns and values together in a TypeScript
tuple. Both frames infer the field names and the value type at each position.
Each fixed name stays required. A name chosen at runtime adds an optional
property. Check for `undefined` to distinguish an omitted field from a SQL
`null`.

```ts
import { fromQueryResult } from 'pandas-typescript'

const orders = fromQueryResult({
  columns: ['id', { name: 'item' }],
  rows: [[9007199254740993n, 'tea'], [2n, null]],
} as const)
const id: bigint | null = orders.get('id').iat(0)
const item: string | null = orders.row(1).item
```

For a subset of fields, both SQL sessions expose `namedRows`. For example,
`namedRows(result, { columns: ['id'] })` reads just the identifier vector
from each columnar batch. For typed rows, use `NamedRowOf<typeof result>`
from the engine package to share the inferred record type.

Both frames preserve the names you select explicitly. In
`orders.select(["id", ...names])`, `id` stays required even when `names`
is empty. Give a stored result the type
`QueryResult<readonly [bigint, string | null], readonly ["id", "item"]>`
to keep this information across function boundaries. Daft accepts the same
two type arguments on `QueryStream`.

With Spark SQL or Iceberg SQL, Daft also accepts
`fromQueryStream(options => session.stream(sql, options))`. Each action
opens a fresh cursor. A preview releases its cursor when iteration stops.
Run against a fixed snapshot when actions should see the same input.

## Pass rows between stages

```js
import { Pipeline as Lakeflow, fromRows } from 'lakeflow'
import { Pipeline as Beam } from 'beam-typescript'
import { fromSource } from 'daft-typescript'

const job = new Lakeflow('shop')
const orders = job.connect('orders', fromRows([{ id: 1n, amount: 5 }, { id: 2n, amount: 3 }]))
await job.run()
const doubled = new Beam()
  .from(() => job.rows(orders, { batchSize: 1 }))
  .map(row => ({ ...row, amount: row.amount * 2 }))
const frame = fromSource(() => doubled)
for await (const row of frame) console.log(row.amount)
```

The amounts are `10` and `6`. A fresh iteration reads the committed rows again.
Use `job.deliver()` to track a destination's position. The complete check
also routes the frame through a streaming Camel split and passes it to
Chronon's `ingestRows`. A configured event ID makes a second pass count two
duplicates. Each completed ingestion batch commits independently.

## Resume a shared table

Enable Change Data Feed on the Delta source and `history: true` on the
provider's registration. Supply an OpenSharing recipient profile in
`retailer.share` with access to the table below.

```js
import { readFile } from 'node:fs/promises'
import { SharingClient } from 'opensharing-typescript/client'
import { Pipeline } from 'lakeflow'
import { sharedDeltaChanges } from 'lakeflow/sharing'

const client = new SharingClient(await readFile('retailer.share', 'utf8'))
const table = { share: 'store', schema: 'sales', name: 'orders' }
const job = new Pipeline('orders', { checkpoint: './orders.sqlite' })
job.connect('feed', sharedDeltaChanges(client, table, { keys: ['id'], maxCommits: 1 }))
for (;;) {
  const update = await job.run()
  console.log(update.metrics[0].written)
  if (!update.hasMore) break
}
```

Each run commits a whole version, including an empty one. Reopening the
checkpoint resumes at the following version. Use business columns as keys.
The change type, commit version and timestamp describe the event. A new
registration ID or a lower version calls for a full refresh and reconciliation
of the destination.

The local check creates its own provider and profile. It overwrites a Delta
table, temporarily revokes access, restores access and checks the resulting
Iceberg rows after reopening the checkpoint. The final replay delivers zero rows.

## Check governed metrics

The local check registers three Delta orders in Unity Catalog and grants an
analyst access to one region. Daft reads the analyst's paged results through
`iterateRows`, including two masked account values. DuckDB registers those
rows and executes an Ossie revenue query. The pandas result contains a single
region and a total of 1,200 cents.
