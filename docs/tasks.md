---
title: "Data engineering examples in TypeScript"
description: "Choose a runnable example for a local PostgreSQL query, a Kafka pipeline, an Iceberg table, or an OpenLineage event in Marquez."
---

# Choose a task

Try a [local example](#run-locally) or choose a task below. The package map shows each library's role, and
the compatibility matrix lists the independent clients used by CI.

| Task | Start here | Main packages |
| --- | --- | --- |
| Ingest orders, review changes and refresh a dashboard | [Maintain a live sales dashboard](/guides/lakehouse-engines) | Zerobus, Lakebranch, Enzyme, Lakepilot, Lakeflow, Reyden, Optima |
| Read Parquet, convert query results or resume a shared table | [Connect independent packages](/guides/independent-packages) | OpenDAL, Beam, Daft, pandas, Lakeflow, OpenSharing |
| Move Kafka records into Iceberg and Delta tables | [Stream Kafka into lakehouse tables](/guides/kafka-to-lakehouse) | `lakehouse-kafka`, `kafka-platform`, `iceberg-catalog`, `iceberg-typescript`, `delta-typescript` |
| Query a current Iceberg snapshot | [Query and refresh Iceberg tables](/guides/query-iceberg) | `iceberg-sql`, `spark-sql`, `iceberg-typescript` |
| Exchange schema and record batches over Flight | [Exchange Arrow Flight data](/guides/arrow-flight) | `arrow-flight`, `apache-arrow` |
| Explore an Iceberg table from an MCP client | [Explore Iceberg with MCP](/guides/explore-iceberg-with-mcp) | `lakehouse-mcp`, `iceberg-typescript`, `iceberg-sql` |
| Read a REST catalog from Python | [Use external Python clients](/guides/python-interop) | `iceberg-catalog`, `iceberg-typescript`, `iceberg-sql` |
| Construct an interoperable relational plan | [Build Substrait plans](/guides/substrait-plans) | `substrait`, `iceberg-sql` |
| Process event-time streams with saved state | [Run stateful stream jobs](/guides/flink-streams) | `flink-typescript`, `lakehouse-kafka` |

## Run locally

### [Read Delta rows with Spark and Iceberg](/guides/delta-spark-iceberg)

Write two orders to a local Delta table. Query the European order with Spark,
then read both IDs through an Iceberg mirror. Each run uses a fresh temporary
folder and removes it when the session ends.

### [Query a local PostgreSQL server](/guides/postgres-local)

Start a PostgreSQL server on a free loopback port, send a parameterized query
through the wire protocol, and close both ends. The script removes its data
directory after the server stops.

### [Record a job in Marquez](/guides/openlineage-marquez)

Create an OpenLineage event for a job that reads orders and writes sales.
Send it to an in-memory Marquez instance and look up the job by namespace.

## Follow the data path

For a streaming workload, identify the Kafka source, choose a table sink,
configure checkpoints, and select a query engine for downstream reads. The
[package map](/packages) shows how the components fit together; the
[compatibility matrix](/compatibility) points to the independent-client checks.
