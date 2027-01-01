---
title: "Trace a paid order from Flink to Flight SQL"
description: "Resume a Flink changelog in Lakeflow, build dbt models in DataFusion, stream a report and inspect its OpenLineage graph in Marquez."
---

# Trace a paid order from Flink to Flight SQL

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Oslo receives two charges for order 1. The second charge changes its total from 900 to 1,200 cents. The update crosses a checkpoint boundary. Follow it into a paid sales report and check which dbt models produced the number.

## Run the example

Use Node.js 22.19 or later and npm. Place current checkouts of the ten packages listed below next to `lakehouse-ecosystem-docs`. Install their development dependencies, then run the helper from the documentation repository.

```sh
cd examples/order-lineage
./run-local.sh
```

The helper builds the local packages and installs them together in a temporary directory. The report process queries a loopback Flight SQL server and exits before Marquez opens its embedded PostgreSQL database. This frees the query engine's memory. The lineage process uses V8's baseline WebAssembly compiler for the short PGlite session. Both processes use the same temporary project. The helper removes that project on exit.

```text
Four orders restored from the Flink changelog. An idle restart wrote zero groups.
dbt built paid_by_shop and report. The positive revenue test passed.
Oslo | 3000 cents | last order 9007199254740993
Lima | 2100 cents | last order 2
Marquez verified datafusion.public.checkout_orders -> model.shop.totals -> datafusion.public.paid_by_shop -> model.shop.report -> datafusion.public.report
Two deliveries, one completed run per model.
```

## Follow the data

| Step | Packages | What to check |
| --- | --- | --- |
| Aggregate five charges | `flink-typescript`, `rocksdb-typescript` | A single batch publishes the bounded changelog and its end offset. The old and new versions of order 1 land on different pages. |
| Resume the log | `lakeflow` | Each new pipeline resumes from SQLite. The fourth run reaches the end and writes zero groups. |
| Build paid sales | `parquet-typescript`, `datafusion-typescript`, `dbt-typescript` | Four orders become a Parquet source. An ephemeral model filters unpaid orders. A table groups cents by shop and a view exposes the report. |
| Query the report | `arrow-flight`, `arrow-typescript` | The TypeScript client reads two results. The last Oslo order ID stays exact as a 64-bit integer. |
| Trace the report | `openlineage-typescript`, `marquez-typescript` | Replay the same pair of dbt artifacts twice. Marquez shows one run for each physical model and four edges from the source to the report. |

The changelog reader uses stable zero-based offsets and a unique order ID. In this example the source is a bounded batch. A continuous job can publish each committed checkpoint to its own durable log segment and retain the offsets required by readers.

## Try a change

In [orders.mjs](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/examples/order-lineage/orders.mjs), change the second charge from 300 to 500 cents. Update the order assertion to 1,400 and the Oslo assertion in [report.mjs](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/examples/order-lineage/report.mjs) to `3200n`. The same source and two published models explain the new total.

[Serve the report to Python](/guides/arrow-flight) · [Explore Marquez](/guides/openlineage-marquez)
