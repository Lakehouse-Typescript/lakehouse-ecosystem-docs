---
title: "Data engineering examples in TypeScript"
description: "Choose a runnable example for a local PostgreSQL query, a Kafka pipeline, an Iceberg table, or an OpenLineage event in Marquez."
---

# Choose a task

Try a [local example](#run-locally) or choose a task below. The
[package map](/packages) links each project to its quick start and command
or library example. The [compatibility matrix](/compatibility) lists the
independent clients used to check each workflow.

| Task | Start here | Main packages |
| --- | --- | --- |
| Ingest orders, review changes and refresh a dashboard | [Maintain a live sales dashboard](/guides/lakehouse-engines) | Zerobus, Lakebranch, Enzyme, Lakepilot, Lakeflow, Reyden, Optima |
| Verify a vector search and trace its latency | [Trace a vector search](/guides/traced-search) | Ray, PyTorch, Qdrant, SciPy, OpenTelemetry, Prometheus, Greptime, Grafana |
| Train on a historical snapshot and score updated rows | [Serve delivery models](/guides/feature-serving) | Hudi, Arrow, scikit-learn, XGBoost, MLflow |
| Compare order eligibility and live features | [Check five dispatch orders](/guides/order-eligibility) | OpenDAL, SQLGlot, SeaTunnel, DataFusion, Chronon |
| Read Parquet, convert query results or resume a shared table | [Connect independent packages](/guides/independent-packages) | OpenDAL, Beam, Daft, pandas, Lakeflow, OpenSharing |
| Move Kafka records into Iceberg and Delta tables | [Stream Kafka into lakehouse tables](/guides/kafka-to-lakehouse) | `lakehouse-kafka`, `kafka-platform`, `iceberg-catalog`, `iceberg-typescript`, `delta-typescript` |
| Reopen a report after an S3 overwrite | [Join two pinned objects](/guides/snapshot-query) | OpenDAL, S3, Arrow, Parquet, Lakehouse MCP |
| Replay a published report through two formats | [Reopen a Delta and Iceberg publication](/guides/publication-replay) | XTable, Unity Catalog, OpenSharing, Lakeflow |
| Search a ledger and verify the match in SQL | [Share one Arrow export](/guides/ledger-search) | ClickHouse, Airflow, Doris, Lance |
| Share an export between workers and recover after a retry | [Replay a shipment export](/guides/shipment-replay) | Daft, OpenDAL, S3, Airflow, Lance, Doris |
| Recover a database sync at a file boundary | [Resume an order sync](/guides/order-changes) | Debezium, SeaTunnel, Arrow, Beam, OpenDAL, Airbyte |
| Upgrade Kafka records and recover partial writes | [Replay orders across schema versions](/guides/evolving-orders) | Schema Registry, Camel, Kafka, Delta, Cassandra, Protobuf |
| Run one query against the same Arrow file in two engines | [Compare ordered pages](/guides/portable-orders) | Substrait, Velox, Arrow, DataFusion, Deequ, DataSketches |
| Query a current Iceberg snapshot | [Query and refresh Iceberg tables](/guides/query-iceberg) | `iceberg-sql`, `spark-sql`, `iceberg-typescript` |
| Follow an order across a restart and trace its report | [Trace a paid order](/guides/order-lineage) | Flink, Lakeflow, dbt, DataFusion, Flight SQL, OpenLineage, Marquez |
| Stream a Parquet report to TypeScript and Python | [Serve Parquet over Flight SQL](/guides/arrow-flight) | `parquet-typescript`, `datafusion-typescript`, `arrow-flight`, `arrow-typescript` |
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
