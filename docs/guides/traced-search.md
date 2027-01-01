---
title: "Trace a vector search from a Grafana panel"
description: "Build a small recommendation index, check Qdrant results with SciPy and follow a latency sample to the matching span and log."
---

# Trace a vector search

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

A customer wants a jacket for a rainy hike. Which three items are closest
to their preferences? How long did the search take, and which request
produced that measurement?

This local example uses the same two searches to answer all three questions.
It checks the rankings after reopening the vector database and follows the
trace links returned by Grafana. The panel queries run through HTTP.

## Run locally

Use Node.js 24 and npm. Place these ten repositories beside the docs
checkout and run `npm ci` in each package.

| Step | Checkouts |
| --- | --- |
| Build the feature matrix | `pandas-typescript`, `numpy-typescript` |
| Project the rows on two workers | `ray-typescript`, `pytorch-typescript` |
| Compare the nearest items | `qdrant-typescript`, `scipy-typescript` |
| Record and inspect the search | `opentelemetry-typescript`, `prometheus-ts`, `greptime-db`, `grafana-typescript` |

From the docs checkout run

```sh
./examples/traced-search/run-local.sh
```

The script installs local package archives in a temporary directory. The
servers use available loopback ports. The run closes the workers and
servers and removes the example databases when it finishes.

Look for `Nearest items: Trail jacket, Parka` and a confirmation from
each metrics store. The histogram bucket depends on the measured time.

The script also runs `layouts.mjs`. It checks 64 float32 and float64
layouts, including transposes, repeated rows, reversed axes and slices
that start partway through the buffer. It compares the results to a
direct calculation of Euclidean distance and checks that the original
buffer stays intact.

## Carry the feature order through workers

In `examples/traced-search/catalog.mjs` the catalog has 11 rows and
four scores per item. The frame exports a single float32 buffer.
NumPy reverses the feature axis to put waterproofing first. Its last
stride is negative, so a reader needs the shape, offset and strides
to traverse the logical rows.

```js
const columns = ['stretch', 'breathability', 'insulation', 'waterproof']
const packed = frame.toMatrixView(columns, { dtype: 'float32' })
const inputs = np.fromView(packed).slice(':', '::-1')
const tasks = fromNumpy(ray, inputs, { parallelism: 2 })
  .mapBatches('vectors', 'encode', 3)
```

`vectors.mjs` contains a fixed matrix of weights. The worker turns each
batch into a PyTorch tensor and multiplies it by those weights to produce
weather protection, warmth and mobility scores. Ray emits batches of
four, four and three rows. The example checks every output value against
the local projection before attaching names and IDs.

## Verify a persisted search

`run.mjs` writes the NumPy matrix and product metadata to Qdrant,
closes the writer and opens a new reader. The query tensor contains two
sets of preferences. SciPy compares them with every item and keeps the
three nearest candidates for each search.

```js
const { indices, distances } = spatial.distance.cdist_topk(
  queries, vectors, 3, 'euclidean',
)
const matches = reader.queryMatrix('gear', {
  vectors: queries, limit: 3, with_payload: ['name'],
})
```

SciPy returns zero-based row positions. The example maps those positions
back to product IDs and compares both the order and the distance of all
six results. Distances use an absolute tolerance of `1e-5` for float32
rounding.

| Preferences | First | Second | Third |
| --- | --- | --- | --- |
| Active in the rain | Trail jacket | Softshell | Anorak |
| Cold weather | Parka | Anorak | Down jacket |

## Follow the measurement back to the request

An exemplar is a measurement attached to a metric with its own timestamp
and labels. `observe.mjs` records one in a sampled span and emits a log
containing the top matches. This keeps individual trace IDs on exemplars
while the histogram series groups requests by route.

```js
const latency = sdk.createExemplarHistogram('search.duration.seconds', {
  unit: 's', boundaries: [0.01, 0.1, 1, 5],
})
await sdk.withSpan('find similar items', async () => {
  const start = performance.now()
  const ids = await search()
  latency.record((performance.now() - start) / 1000, { route: '/similar' })
  sdk.logger.emit({ body: 'Nearest items: ' + ids.join(', ') })
})
```

The collector sends JSON metrics to Prometheus and Protobuf metrics,
spans and logs to Greptime. `dashboard.mjs` binds the two local endpoints
as Grafana data sources and issues one panel request for both of them.

```text
search_duration_seconds_bucket{route="/similar"}
```

For each response the example finds the bucket with a count of one,
reads the exemplar's `trace_id` field and opens its Grafana data link.
The local viewer uses a parameterized query against Greptime's
`opentelemetry_traces` and `opentelemetry_logs` tables. The final
assertions check the span ID, operation name and log message.
