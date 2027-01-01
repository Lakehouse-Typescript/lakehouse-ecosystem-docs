---
title: "Run one order query in two engines"
description: "Run one binary Substrait plan over the same Arrow file in Velox and DataFusion, then verify the result with Deequ and DataSketches."
---

# Run one order query in two engines

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

The report asks for the next three approved orders after the highest score.
Bonn and Oslo tie, so the order ID breaks the tie. Tokyo has a missing score
and sorts last. The score stays out of the report.

| Order ID | Town |
| ---: | --- |
| 9007199254740995 | Bonn |
| 9007199254740996 | Oslo |
| 9223372036854775807 | 東京 |

The first two IDs become the same JavaScript `number`. The example uses signed
64-bit Arrow values and JavaScript `bigint` throughout.

## Run the example

Use Node.js 24, Bash and npm. Place the six sibling checkouts named in
`examples/portable-orders/run-local.sh` beside the docs and install their
development dependencies. From the docs checkout, run

```sh
./examples/portable-orders/run-local.sh
```

The helper packs the current builds into a temporary project. The example
constructs the Arrow file and the binary query plan in memory.

## Query the recovered Kafka batch

For a live source, run the combined example from the same checkout.

```sh
./examples/connected-orders/run-local.sh
```

The script builds the packages from both examples together. It runs the
[broker restart](/guides/evolving-orders#restart-the-broker), scans the
committed Delta history in Arrow batches of two and closes the stores.
Velox consumes those batches directly. DataFusion reads the same batches as
an Arrow IPC stream. Both engines return the following report.

| Kafka offset | Order | Currency |
| ---: | --- | --- |
| 0 | A | EUR |
| 1 | B | USD |
| 3 | C | EUR |

Offset 2 carried a tombstone. The broker and both stores keep 4 as their next
offset. The example reconciles the report with Cassandra by order ID, then
checks the three consumed event positions with Deequ, HLL and Theta.

## Bind the source and run the plan

In `examples/portable-orders/portable.mjs`, the scan checks approval and an
ID threshold, then selects city, ID and score in that order. Sorting uses the
new field positions. The final projection gives the two output columns their
report names.

```ts
const query = compileNamedTableQuery(wire);
const plan = fromSubstrait(query, path => {
  assert.deepEqual(path, ['orders']);
  return fromIPC(ipc);
});
const result = await toArrow(plan);
```

The table resolver chooses the data for each named path. Velox keeps the best
four rows, skips the first, and writes the three remaining rows to Arrow.
The plan supplies the output types even for an empty page.

DataFusion reads the same Arrow bytes and executes SQL rendered from the same
binary plan. The example compares each ordered row against the expected page.

```ts
fusion.register('orders', await fusion.fromArrow(ipc));
const rows = await fusion.sql(planToSql(wire)).toRows({ integers: 'bigint' });
```

## Check the Arrow result

Deequ checks the row count, unique order IDs and complete town names through
`fromArrow(result)`. HLL and Theta ingest each batch's ID column directly
with `updateInt64s(batch.getChild('order_id'))`. Both sketches give a distinct
count of three here. The uniqueness check remains exact as the dataset grows.

For the underlying field order and emit rules, see
[Build Substrait plans](/guides/substrait-plans).
