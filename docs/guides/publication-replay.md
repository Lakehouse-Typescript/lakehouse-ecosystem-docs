---
title: "Replay a Delta and Iceberg publication"
description: "Publish Delta orders through XTable and Unity Catalog, share both formats and restart a Lakeflow report at a consistent checkpoint."
---

# Replay a Delta and Iceberg publication

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

A supplier renames `units` to `qty`. Its Iceberg snapshot ID stays the same.
Yesterday’s report needs the original column name, and today’s pipeline needs
the new one. Save a publication when the report runs, then use it to reopen
both formats after the rename.

## Run the example

Use Node.js 22.19 or later, Bash and npm. The
[example folder](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/tree/main/examples/publication-replay)
contains three local programs. The helper builds the sibling checkouts listed
in `run-local.sh` and installs their archives together in a temporary directory.
Install each checkout’s development dependencies first.

```sh
cd examples/publication-replay
./run-local.sh
```

The programs use temporary directories, embedded SQLite databases and loopback
servers. Each one checks the rows and closes its servers on exit.

## Write each order once

In `shared-replay.mjs`, Delta records each order and its changes. XTable publishes
an Iceberg mirror through Unity Catalog using the same Parquet files. OpenSharing
serves the Delta change feed and loads the current Iceberg metadata from the
catalog. Lakeflow reads both interfaces and compares every order before
committing its report.

```ts
import { openMirrorPair, syncDeltaToIceberg } from 'xtable-typescript';

const iceberg = { catalog: unity, table: { namespace: ['sales'], name: 'orders_iceberg' } };
await syncDeltaToIceberg(deltaPath, { target: iceberg });
const close = await openMirrorPair({ delta: deltaPath, iceberg });
const saved = JSON.stringify(close.pin);
```

The latest pair stays at the published version while Delta advances. To
reproduce the close later, pass the saved receipt or the exact published
Delta version.

```ts
const replay = await openMirrorPair({ delta: deltaPath, iceberg, pin: JSON.parse(saved) });
for await (const row of replay.iceberg.scan()) console.log(row.units);
```

Each stage starts in a fresh process. The two counts show writes through the
Delta and Iceberg connectors.

| Stage | Expected result |
| --- | --- |
| First run | Both connectors write one order. |
| Rename | Lakeflow keeps the previous checkpoint as the schema changes. |
| Full refresh | Both connectors write the same two orders using the new schema. |
| Interrupted report | Both cursors stay at the committed checkpoint. |
| Retry | Each connector writes the third order once. |
| Idle restart | Both connectors write zero rows. |

The final quantities are 5, 12 and 21. The last order ID,
`9007199254740995`, travels as a bigint and prints as a decimal string.

## Pick the reader for your audience

The sharing example uses a dedicated orders directory. Its recipient has
full access to the table and retained history. The provider’s
`loadLocalIceberg` callback looks up the committed metadata in Unity Catalog
for that directory.

For a regional analyst, `published-orders.mjs` uses the Unity Catalog rows API
and a region filter. It registers separate Delta and Iceberg names. The
publisher scopes the mirror reader to the dedicated parent of the metadata
and data directories. The analyst sees 1,250 cents for the saved close and
1,525 cents for the current EU orders through each name.

```ts
const oldDelta = await reader.rows('retail.sales.orders', { delta_version: pin.deltaVersion });
if (pin.icebergSnapshotId !== null) {
  const oldIceberg = await reader.rows('retail.sales.orders_iceberg', {
    iceberg_snapshot_id: pin.icebergSnapshotId,
  });
}
```

Unity Catalog applies today’s registered projection, grants, filters and masks
to historical rows. XTable’s paired readers use the publication’s original schema.
For an empty Iceberg publication the receipt carries a null snapshot ID.

## Keep history available

`mirror-pairs.mjs` runs both sync directions against an Iceberg REST catalog.
It checks three schemas on one snapshot, a Delta checkpoint, replacement
tables and snapshot expiry. Keep the Delta log, Iceberg metadata log,
snapshots, data and delete files for the replay window you need.
`VERSION_UNAVAILABLE` identifies a version outside the published or retained
history.

Continue with [a Spark query over Delta](/guides/delta-spark-iceberg) or
[trace a report from Flink to Flight SQL](/guides/order-lineage).
