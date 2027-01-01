---
title: "Train on a Hudi snapshot and serve predictions through MLflow"
description: "Train two delivery models from the same Arrow batches and score new data by column name."
---

# Train on a snapshot and serve predictions

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

A courier updates one route from one kilometre to nine. Training uses the
original delivery records. Scoring uses the updated route. This example keeps
both versions in Hudi, trains two models in Node.js and serves them together
through one MLflow registry alias.

## Run locally

Use Node.js 24 and npm. Place the docs checkout beside `arrow-typescript`,
`parquet-typescript`, `hudi-typescript`, `sklearn-typescript`,
`xgboost-typescript` and `mlflow-typescript`. Install the development
dependencies in each package with `npm ci`. From the docs checkout, run

```sh
./examples/feature-serving/run-local.sh
```

The script builds and packs the six checkouts, installs them together in a
temporary directory and starts local tracking and inference servers. It
prints the training instant, the registry alias and the two estimates.
Both servers close and the temporary data is removed after the checks.

| Check | Expected result |
| --- | --- |
| Historical snapshot | 40 deliveries in five batches, 900 total minutes |
| Updated route for delivery `9007199254740993` | About 25 minutes from both models |
| Arrow stream and file | Exact delivery IDs and the same predictions as direct calls |
| JSON records and split data | Matching predictions for a small integer ID |
| Missing distance | HTTP 400 naming the required feature |

## Choose the training instant

The script in `examples/feature-serving/serve.mjs` records the first commit, updates a delivery and opens the table again.
`asOf(instant)` fixes the training set to the earlier commit. A model tag
called `hudi.instant` records that decision. Select only the columns needed
for fitting.

```js
const snapshot = await latest.asOf(instant)
const features = ['distance', 'stops']
const columns = [...features, 'minutes']
const batches = await Array.fromAsync(scanArrow(snapshot, { columns, batchSize: 8 }))
const training = new Table(arrowSchema(snapshot, { columns }), batches)
const linear = new NamedPredictor(new LinearRegression(), features).fit(training, 'minutes')
const data = DMatrix.fromArrow(training, { features, label: 'minutes' })
```

The example collects the batches for a small training run. For larger
prediction jobs, pass each batch from `scanArrow` directly to `invokeArrow`
and consume each result before reading the next batch.

## Restore the registered version

The model directory contains an MLflow signature, a JavaScript entry point,
a saved named predictor and an XGBoost UBJSON model. The example uploads them,
assigns `delivery@champion` and removes the original directory. MLflow then
downloads the registered version under the application directory so the
model can import the installed prediction packages.

```js
const server = await createMlflowModelServer({
  modelUri: 'models:/delivery@champion', trackingUri,
  modelDownloadRoot: root, port: 0,
})
const endpoint = new URL('/invocations', await server.listen())
```

## Score the updated route

The request puts `stops` first and includes the observed `minutes`. MLflow
projects the declared inputs in signature order. Each estimator selects
`distance` and `stops` by name. The model returns the delivery ID beside
the two estimates, so consumers can join results back to the source data.

```js
import { invokeArrow } from 'mlflow-typescript/arrow'

const columns = ['stops', 'minutes', 'delivery', 'distance']
for await (const batch of scanArrow(latest, { columns, batchSize: 8 })) {
  const result = await invokeArrow(endpoint, batch)
  if (result.format !== 'json') console.table(result.predictions.toArray())
}
```

Use Arrow `int64` for full-width delivery IDs. JSON clients can use
`dataframe_records` or `dataframe_split` with safe integer IDs.
