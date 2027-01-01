---
title: "Lakehouse package and command directory"
description: "Find a package by task, open its quick start and try a command or library example. Explore streaming, SQL, storage, infrastructure, scientific computing and graphics."
---

# Package map

Choose a package to open its quick start. Follow a command to see how to
run it, or select **Example** to try the next step with a library. For a
full list of commands and aliases in your checkouts, use the
[local command lookup](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs#find-a-command).

- [Streaming and orchestration](#streaming-and-orchestration)
- [Table formats and data files](#table-formats-and-data-files)
- [Query and interchange](#query-and-interchange)
- [Databases and messaging](#databases-and-messaging)
- [Infrastructure and services](#infrastructure-and-services)
- [Analytics and machine learning](#analytics-and-machine-learning)
- [Graphics and media](#graphics-and-media)

To use several packages together, try
[a shared Iceberg table in Go, TypeScript and C#](/guides/iceberg-local),
[Delta with Spark and Iceberg](/guides/delta-spark-iceberg),
[PostgreSQL with a wire client](/guides/postgres-local), or
[OpenLineage with Marquez](/guides/openlineage-marquez).

## Install a package

Use `npm install <package>` for a published library. For a checkout, follow
the [local build steps](/guides/independent-packages#try-local-builds) to
install the archive produced by `npm pack`.
For [Argo CD](https://github.com/Lakehouse-Typescript/argocd#try-it), follow
the source setup. The [Snowflake dashboard](https://github.com/Lakehouse-Typescript/snowflake-analytics#local-dashboard)
and [Ray sample workloads](https://github.com/Lakehouse-Typescript/ray-typescript#run-the-examples)
also use a checkout. Their libraries and CLIs install directly from npm.

## Local package combinations

Use [local archives](/guides/independent-packages) for the following workflows.
Each checkout builds its own package. Lake repositories keep the `-typescript`
suffix in their directory names. Use the short package name for imports.
For example, build `lakeflow-typescript` and import `Pipeline` from `lakeflow`.

| Task | Packages |
| --- | --- |
| [Ingest orders over HTTP or gRPC](/guides/lakehouse-engines) | `zerobus-typescript` |
| [Review and merge table changes](/guides/lakehouse-engines) | `lakebranch`, `iceberg-catalog` |
| [Maintain and serve incremental SQL views](/guides/lakehouse-engines) | `enzyme-typescript`, `lakeflow`, `reyden-typescript` |
| [Plan and apply table maintenance](/guides/lakehouse-engines) | `lakepilot`, `optima-typescript` |
| Compare keyed exports with exact integers and decimals | `lakediff`, `laketypes` |
| Replay interrupted writes and resume from saved receipts | `lakereplay`, `lakecheckpoints` |
| Combine text and vector rankings | `lakesearch`, `lucene-typescript`, `faiss-typescript` |
| Open a Parquet file and work with selected rows | `opendal-typescript`, `parquet-typescript`, `beam-typescript`, `daft-typescript`, `deequ-typescript` |
| Turn a query result into a dataframe | `pandas-typescript` or `daft-typescript` with `duckdb-typescript`, `doris-typescript`, `greptime-db`, `iceberg-sql` or `spark-sql` |
| Translate PostgreSQL expressions for another engine | `sqlglot-typescript` |
| Follow a shared Delta change feed | `opensharing-typescript`, `lakeflow` |
| Route events and compute features | `camel-typescript`, `chronon-typescript` |
| Query governed business metrics | `unity-catalog`, `delta-typescript`, `ossie-typescript`, `duckdb-typescript` |
| [Calculate unit prices](/guides/independent-packages#calculate-unit-prices) | Start with `scipy-typescript`. Add `sympy-typescript`, `numpy-typescript`, `pytorch-typescript`, `pandas-typescript` and `sklearn-typescript` for the complete example. |

## Streaming and orchestration

### Connectors and event streams

| Package | What to try | Command or example |
| --- | --- | --- |
| [`airbyte-typescript`](https://github.com/Lakehouse-Typescript/airbyte-typescript#quick-start) | Sync records between connectors | [`airbyte`](https://github.com/Lakehouse-Typescript/airbyte-typescript#command-line) |
| [`automq-typescript`](https://github.com/Lakehouse-Typescript/automq-typescript#try-a-restart) | Resume a Kafka broker from a shared log | [`automq-typescript`](https://github.com/Lakehouse-Typescript/automq-typescript#start-a-kafka-endpoint) |
| [`beam-typescript`](https://github.com/Lakehouse-Typescript/beam-typescript#quick-start) | Group events and update late totals | [Example](https://github.com/Lakehouse-Typescript/beam-typescript#resume-a-file-pipeline) |
| [`camel-typescript`](https://github.com/Lakehouse-Typescript/camel-typescript#quick-start) | Route messages through integration steps | [`camel-ts`](https://github.com/Lakehouse-Typescript/camel-typescript#command-line) |
| [`chronon-typescript`](https://github.com/Lakehouse-Typescript/chronon-typescript#quick-start) | Calculate features at observation time | [`chronon`](https://github.com/Lakehouse-Typescript/chronon-typescript#command-line) |
| [`debezium`](https://github.com/Lakehouse-Typescript/debezium#quick-start) | Capture database changes and save offsets | [`debezium`](https://github.com/Lakehouse-Typescript/debezium#command-line) |
| [`fluss-typescript`](https://github.com/Lakehouse-Typescript/fluss-typescript#try-an-order-update) | Read order updates from a snapshot cursor | [`fluss-typescript`](https://github.com/Lakehouse-Typescript/fluss-typescript#run-the-service) |
| [`iggy-typescript`](https://github.com/Lakehouse-Typescript/iggy-typescript#try-it-locally) | Resume an event stream at the next offset | [`iggy-typescript`](https://github.com/Lakehouse-Typescript/iggy-typescript#run-the-server) |
| [`kafka-platform`](https://github.com/Lakehouse-Typescript/kafka-platform#quick-start) | Run a Kafka broker and exchange records | [`kafka-server`, `kafka-topics`](https://github.com/Lakehouse-Typescript/kafka-platform#command-line) |
| [`lakehouse-kafka`](https://github.com/Lakehouse-Typescript/lakehouse-kafka#quick-start-iceberg) | Write Kafka records to Iceberg and Delta | [Example](https://github.com/Lakehouse-Typescript/lakehouse-kafka#check-a-restart) |
| [`nats-typescript`](https://github.com/Lakehouse-Typescript/nats-typescript#try-it-locally) | Publish messages and resume JetStream consumers | [`nats-typescript`](https://github.com/Lakehouse-Typescript/nats-typescript#command-line) |
| [`olake-typescript`](https://github.com/Lakehouse-Typescript/olake-typescript#try-a-restart) | Replicate SQLite changes to Iceberg | [`olake`](https://github.com/Lakehouse-Typescript/olake-typescript#copy-a-table-from-the-cli) |
| [`pulsar-typescript`](https://github.com/Lakehouse-Typescript/pulsar-typescript#try-a-restart) | Redeliver an unacknowledged order after restart | [`pulsar-typescript`](https://github.com/Lakehouse-Typescript/pulsar-typescript#start-the-broker) |
| [`rabbitmq-typescript`](https://github.com/Lakehouse-Typescript/rabbitmq-typescript#quick-start) | Publish and consume AMQP messages | [Example](https://github.com/Lakehouse-Typescript/rabbitmq-typescript#compare-delivery-after-a-restart) |
| [`redpanda-typescript`](https://github.com/Lakehouse-Typescript/redpanda-typescript#try-it-locally) | Read committed events after a leader change | [`redpanda-typescript`](https://github.com/Lakehouse-Typescript/redpanda-typescript#start-a-server) |
| [`rocketmq-typescript`](https://github.com/Lakehouse-Typescript/rocketmq-typescript#try-a-payment-recovery) | Recover a payment and retry delivery | [`rocketmq-typescript`](https://github.com/Lakehouse-Typescript/rocketmq-typescript#run-a-broker) |
| [`seatunnel-typescript`](https://github.com/Lakehouse-Typescript/seatunnel-typescript#quick-start) | Validate and run a data transfer job | [`seatunnel-ts`](https://github.com/Lakehouse-Typescript/seatunnel-typescript#command-line) |
| [`sling-typescript`](https://github.com/Lakehouse-Typescript/sling-typescript#try-it-locally) | Load CSV changes into SQLite and export Parquet | [`sling`](https://github.com/Lakehouse-Typescript/sling-typescript#use-the-cli) |
| [`tableflow`](https://github.com/Lakehouse-Typescript/tableflow#quick-start) | Materialize a Kafka topic as a table | [`tableflow`](https://github.com/Lakehouse-Typescript/tableflow#command-line) |
| [`transferia-typescript`](https://github.com/Lakehouse-Typescript/transferia-typescript#try-a-restart) | Resume a transfer midway through a message | [`transferia`](https://github.com/Lakehouse-Typescript/transferia-typescript#transfer-a-snapshot-and-its-changes) |
| [`zerobus-typescript`](https://github.com/Lakehouse-Typescript/zerobus-typescript#quick-start) | Ingest records over HTTP and gRPC | [`zerobus`](https://github.com/Lakehouse-Typescript/zerobus-typescript#command-line) |

### Workflows, recovery and maintenance

| Package | What to try | Command or example |
| --- | --- | --- |
| [`airflow-typescript`](https://github.com/Lakehouse-Typescript/airflow-typescript#quick-start) | Schedule a DAG and inspect its tasks or [add a provider](https://github.com/Lakehouse-Typescript/airflow-typescript#add-a-provider) | [`airflow`](https://github.com/Lakehouse-Typescript/airflow-typescript#command-line) |
| [`bruin-typescript`](https://github.com/Lakehouse-Typescript/bruin-typescript#run-an-orders-pipeline) | Run a DuckDB pipeline and check order totals | [`bruin-ts`](https://github.com/Lakehouse-Typescript/bruin-typescript#install-from-source) |
| [`enzyme-typescript`](https://github.com/Lakehouse-Typescript/enzyme-typescript#quick-start) | Refresh a materialized view incrementally | [`enzyme`](https://github.com/Lakehouse-Typescript/enzyme-typescript#command-line) |
| [`flink-typescript`](https://github.com/Lakehouse-Typescript/flink-typescript#quick-start) | Process event streams with keyed state | [Example](https://github.com/Lakehouse-Typescript/flink-typescript#recover-a-running-total) |
| [`lakebranch`](https://github.com/Lakehouse-Typescript/lakebranch-typescript#quick-start) | Review changes across Iceberg and Delta | [`lakebranch`](https://github.com/Lakehouse-Typescript/lakebranch-typescript#command-line) |
| [`lakecheckpoints`](https://github.com/Lakehouse-Typescript/lakecheckpoints-typescript#try-a-restart) | Resume a batch after a partial delivery | [`lakecheckpoints`](https://github.com/Lakehouse-Typescript/lakecheckpoints-typescript#inspect-progress) |
| [`lakediff`](https://github.com/Lakehouse-Typescript/lakediff-typescript#try-the-orders-example) | Compare exports by key and exact value | [`lakediff`](https://github.com/Lakehouse-Typescript/lakediff-typescript#compare-json-lines) |
| [`lakeflow`](https://github.com/Lakehouse-Typescript/lakeflow-typescript#quick-start) | Run an incremental data pipeline | [`lakeflow`](https://github.com/Lakehouse-Typescript/lakeflow-typescript#command-line) |
| [`lakepilot`](https://github.com/Lakehouse-Typescript/lakepilot-typescript#quick-start) | Plan compaction and table maintenance | [`lakepilot`](https://github.com/Lakehouse-Typescript/lakepilot-typescript#command-line) |
| [`lakereplay`](https://github.com/Lakehouse-Typescript/lakereplay-typescript#run-the-example) | Replay delivery failures from a saved seed | [`lakereplay`](https://github.com/Lakehouse-Typescript/lakereplay-typescript#save-and-replay-a-schedule) |
| [`nextflow-typescript`](https://github.com/Lakehouse-Typescript/nextflow-typescript#quick-start) | Plan and resume a workflow | [`nextflow-ts`](https://github.com/Lakehouse-Typescript/nextflow-typescript#command-line) |
| [`optima-typescript`](https://github.com/Lakehouse-Typescript/optima-typescript#quick-start) | Choose indexes for a query workload | [`optima`](https://github.com/Lakehouse-Typescript/optima-typescript#command-line) |
| [`pekko-typescript`](https://github.com/Lakehouse-Typescript/pekko-typescript#quick-start) | Coordinate actors and recover their state | [Example](https://github.com/Lakehouse-Typescript/pekko-typescript#check-an-actor-after-a-restart) |
| [`ray-typescript`](https://github.com/Lakehouse-Typescript/ray-typescript#quick-start) | Run tasks and actors across workers | [`ray`](https://github.com/Lakehouse-Typescript/ray-typescript#command-line) |
| [`risingwave`](https://github.com/Lakehouse-Typescript/risingwave#quick-start) | Maintain SQL views over changing data | [`risingwave`](https://github.com/Lakehouse-Typescript/risingwave#command-line) |
| [`temporal-typescript`](https://github.com/Lakehouse-Typescript/temporal-typescript#quick-start) | Run durable workflows with persistent history | [`temporal`](https://github.com/Lakehouse-Typescript/temporal-typescript#command-line) |

## Table formats and data files

### Tables and catalogs

| Package | What to try | Command or example |
| --- | --- | --- |
| [`delta-typescript`](https://github.com/Lakehouse-Typescript/delta-lake#quick-start) | Write versioned Delta tables | [`delta`](https://github.com/Lakehouse-Typescript/delta-lake#command-line) |
| [`ducklake-typescript`](https://github.com/Lakehouse-Typescript/ducklake-typescript#quick-start) | Keep Parquet snapshots in a SQL catalog | [Example](https://github.com/Lakehouse-Typescript/ducklake-typescript#check-a-snapshot-across-sessions) |
| [`hive-metastore`](https://github.com/Lakehouse-Typescript/hive-metastore#quick-start) | Manage Hive metadata over Thrift | [`hive-metastore`](https://github.com/Lakehouse-Typescript/hive-metastore#command-line) |
| [`hudi-typescript`](https://github.com/Lakehouse-Typescript/hudi-typescript#quick-start) | Upsert records and read Hudi snapshots | [`hudi`](https://github.com/Lakehouse-Typescript/hudi-typescript#command-line) |
| [`iceberg-catalog`](https://github.com/Lakehouse-Typescript/iceberg-catalog#quick-start) | Serve an Iceberg REST catalog | [`iceberg-catalog`](https://github.com/Lakehouse-Typescript/iceberg-catalog#command-line) |
| [`iceberg-csharp`](https://github.com/Lakehouse-Typescript/iceberg-csharp#quick-start) | Inspect Iceberg metadata and rows from .NET | [`iceberg-cs`](https://github.com/Lakehouse-Typescript/iceberg-csharp#command-line) |
| [`iceberg-typescript`](https://github.com/Lakehouse-Typescript/iceberg-typescript#quickstart) | Create Iceberg tables and inspect snapshots | [`iceberg`](https://github.com/Lakehouse-Typescript/iceberg-typescript#command-line) |
| [`opensharing-typescript`](https://github.com/Lakehouse-Typescript/opensharing-typescript#quick-start) | Share tables and resume change feeds | [`opensharing`](https://github.com/Lakehouse-Typescript/opensharing-typescript#command-line) |
| [`paimon-typescript`](https://github.com/Lakehouse-Typescript/paimon-typescript#quick-start) | Track record versions in a Paimon table | [`paimon`](https://github.com/Lakehouse-Typescript/paimon-typescript#command-line) |
| [`unity-catalog`](https://github.com/Lakehouse-Typescript/unity-catalog#quick-start) | Apply row filters and column masks | [`unity-catalog`](https://github.com/Lakehouse-Typescript/unity-catalog#command-line) |
| [`xtable-typescript`](https://github.com/Lakehouse-Typescript/xtable-typescript#quick-start) | Mirror metadata across table formats | [`xtable`](https://github.com/Lakehouse-Typescript/xtable-typescript#command-line) |

### Columnar data, files and storage

| Package | What to try | Command or example |
| --- | --- | --- |
| [`adbc-typescript`](https://github.com/Lakehouse-Typescript/adbc-typescript#run-a-transfer) | Transfer Arrow batches between database drivers | [Example](https://github.com/Lakehouse-Typescript/adbc-typescript#check-the-copy-by-key) |
| [`arrow-flight`](https://github.com/Lakehouse-Typescript/arrow-flight#quick-start) | Serve Arrow batches over Flight SQL | [Example](https://github.com/Lakehouse-Typescript/arrow-flight#stream-a-sql-result) |
| [`arrow-typescript`](https://github.com/Lakehouse-Typescript/arrow-typescript#quick-start) | Build and read columnar IPC files | [Example](https://github.com/Lakehouse-Typescript/arrow-typescript#query-the-same-file-twice) |
| [`avro-type`](https://github.com/Lakehouse-Typescript/avro-typescript#quick-start) | Encode Avro messages and container files | [Example](https://github.com/Lakehouse-Typescript/avro-typescript#keep-large-ids-exact) |
| [`hadoop-typescript`](https://github.com/Lakehouse-Typescript/hadoop-typescript#quick-start) | Inspect files and run Hadoop jobs | [`hadoop-fs`, `hadoop-mapreduce`](https://github.com/Lakehouse-Typescript/hadoop-typescript#command-line) |
| [`luovell-typescript`](https://github.com/Lakehouse-Typescript/luovell-typescript#quick-start) | Read spreadsheets and export reports | [`luovell`](https://github.com/Lakehouse-Typescript/luovell-typescript#command-line) |
| [`opendal-typescript`](https://github.com/Lakehouse-Typescript/opendal-typescript#quick-start) | Read object ranges across storage backends | [Example](https://github.com/Lakehouse-Typescript/opendal-typescript#reuse-an-open-file) |
| [`parquet-typescript`](https://github.com/Lakehouse-Typescript/parquet-typescript#quick-start) | Read selected columns and inspect GeoParquet | [`geoparquet`](https://github.com/Lakehouse-Typescript/parquet-typescript#command-line) |
| [`s3-typescript`](https://github.com/Lakehouse-Typescript/s3-typescript#quick-start) | Serve S3 objects and verify stored data | [`s3`](https://github.com/Lakehouse-Typescript/s3-typescript#command-line) |
| [`seaweedfs-typescript`](https://github.com/Lakehouse-Typescript/seaweedfs-typescript#quick-start) | Store files by path or volume ID | [`seaweedfs`](https://github.com/Lakehouse-Typescript/seaweedfs-typescript#run-locally) |

### Schemas, contracts and quality

| Package | What to try | Command or example |
| --- | --- | --- |
| [`asyncapi-typescript`](https://github.com/Lakehouse-Typescript/asyncapi-typescript#try-it-locally) | Generate a client from an AsyncAPI document | [`asyncapi-ts`](https://github.com/Lakehouse-Typescript/asyncapi-typescript#command-line) |
| [`buffers-protocol`](https://github.com/Lakehouse-Typescript/buffers-protocol#quick-start) | Compile Protobuf schemas and serialize records | [`buffers-protocol`, `protoc-gen-protobuf-typescript`](https://github.com/Lakehouse-Typescript/buffers-protocol#command-line) |
| [`cloudevents-typescript`](https://github.com/Lakehouse-Typescript/cloudevents-typescript#try-it-locally) | Carry one event over HTTP, Kafka and NATS | [Example](https://github.com/Lakehouse-Typescript/cloudevents-typescript#check-an-event-across-transports) |
| [`data-contracts-typescript`](https://github.com/Lakehouse-Typescript/data-contracts-typescript#try-the-orders-example) | Validate rows and generate schemas from ODCS | [`odcs`](https://github.com/Lakehouse-Typescript/data-contracts-typescript#use-the-cli) |
| [`deequ-typescript`](https://github.com/Lakehouse-Typescript/deequ-typescript#quick-start) | Check missing values and duplicate keys | [Example](https://github.com/Lakehouse-Typescript/deequ-typescript#verify-a-query-result) |
| [`great-expectations-typescript`](https://github.com/Lakehouse-Typescript/great-expectations-typescript#try-the-example) | Validate batches against expectation suites | [`gx-ts`](https://github.com/Lakehouse-Typescript/great-expectations-typescript#run-a-suite-from-the-terminal) |
| [`laketypes`](https://github.com/Lakehouse-Typescript/laketypes-typescript#run-the-full-example) | Preserve integers, decimals and timestamps | [Example](https://github.com/Lakehouse-Typescript/laketypes-typescript#compare-two-exports) |
| [`openmetadata-typescript`](https://github.com/Lakehouse-Typescript/openmetadata-typescript#trace-order-quality-through-reports) | Follow a quality result into downstream reports | [Example](https://github.com/Lakehouse-Typescript/openmetadata-typescript#trace-a-single-column) |
| [`schema-registry-kafka`](https://github.com/Lakehouse-Typescript/schema-registry-kafka#quick-start) | Register and evolve Kafka schemas | [`schema-registry-kafka`](https://github.com/Lakehouse-Typescript/schema-registry-kafka#command-line) |

## Query and interchange

### SQL engines and query plans

| Package | What to try | Command or example |
| --- | --- | --- |
| [`cedar-db`](https://github.com/Lakehouse-Typescript/cedar-db#quick-start) | Join trades to the latest available quote | [`cedar-db`](https://github.com/Lakehouse-Typescript/cedar-db#command-line) |
| [`clickhouse-typescript`](https://github.com/Lakehouse-Typescript/clickhouse-typescript#quick-start) | Run analytical SQL over MergeTree tables | [`npm start`](https://github.com/Lakehouse-Typescript/clickhouse-typescript#command-line) |
| [`datafusion-typescript`](https://github.com/Lakehouse-Typescript/datafusion-typescript#quick-start) | Query files with SQL and DataFrames | [`datafusion`](https://github.com/Lakehouse-Typescript/datafusion-typescript#command-line) |
| [`dbt-typescript`](https://github.com/Lakehouse-Typescript/dbt-typescript#quick-start) | Build SQL models and inspect their dependencies | [`dbt`, `mf`](https://github.com/Lakehouse-Typescript/dbt-typescript#command-line) |
| [`doris-typescript`](https://github.com/Lakehouse-Typescript/doris-typescript#quick-start) | Aggregate or replace rows by key | [`doris-ts`](https://github.com/Lakehouse-Typescript/doris-typescript#command-line) |
| [`duckdb-typescript`](https://github.com/Lakehouse-Typescript/duckdb-typescript#quick-start) | Query local files and in-memory tables | [`duckdb-ts`](https://github.com/Lakehouse-Typescript/duckdb-typescript#command-line) |
| [`firebolt-typescript`](https://github.com/Lakehouse-Typescript/firebolt-typescript#quick-start) | Accelerate repeated SQL aggregations | [`firebolt-ts`](https://github.com/Lakehouse-Typescript/firebolt-typescript#command-line) |
| [`greptime-db`](https://github.com/Lakehouse-Typescript/greptime-db#quick-start) | Interpolate and query time series | [`greptime-db`](https://github.com/Lakehouse-Typescript/greptime-db#command-line) |
| [`iceberg-go-sql`](https://github.com/Lakehouse-Typescript/iceberg-go-sql#quick-start) | Query Iceberg tables from Go | [Example](https://github.com/Lakehouse-Typescript/iceberg-go-sql#compare-the-same-table-across-languages) |
| [`iceberg-sql`](https://github.com/Lakehouse-Typescript/iceberg-sql#quickstart) | Run parameterized SQL over Iceberg | [Example](https://github.com/Lakehouse-Typescript/iceberg-sql#read-a-newer-snapshot) |
| [`ossie-typescript`](https://github.com/Lakehouse-Typescript/ossie-typescript#quick-start) | Define and query business metrics | [`ossie`](https://github.com/Lakehouse-Typescript/ossie-typescript#command-line) |
| [`pinot-typescript`](https://github.com/Lakehouse-Typescript/pinot-typescript#try-it-locally) | Query Kafka events and local rows with SQL | [`pinot-typescript`](https://github.com/Lakehouse-Typescript/pinot-typescript#command-line) |
| [`reyden-typescript`](https://github.com/Lakehouse-Typescript/reyden-typescript#quick-start) | Join Iceberg and Delta data in one report | [`reyden`](https://github.com/Lakehouse-Typescript/reyden-typescript#command-line) |
| [`spark-sql`](https://github.com/Lakehouse-Typescript/spark-sql#embedded-sql) | Run Spark SQL locally or on a cluster | [Example](https://github.com/Lakehouse-Typescript/spark-sql#check-a-refreshed-table) |
| [`sqlglot-typescript`](https://github.com/Lakehouse-Typescript/sqlglot-typescript#quick-start) | Translate SQL and trace column lineage | [`sqlglot-typescript`](https://github.com/Lakehouse-Typescript/sqlglot-typescript#command-line) |
| [`substrait`](https://github.com/Lakehouse-Typescript/substrait#quick-start) | Build and validate portable query plans | [Example](https://github.com/Lakehouse-Typescript/substrait#execute-one-plan-in-two-engines) |
| [`timeplus-typescript`](https://github.com/Lakehouse-Typescript/timeplus-typescript#quick-start) | Run streaming SQL over incoming data | [`timeplus`](https://github.com/Lakehouse-Typescript/timeplus-typescript#command-line) |
| [`trino-typescript`](https://github.com/Lakehouse-Typescript/trino-typescript#quick-start) | Run paged queries through a coordinator | [`trino-server`](https://github.com/Lakehouse-Typescript/trino-typescript#command-line) |
| [`velox-typescript`](https://github.com/Lakehouse-Typescript/velox-typescript#quick-start) | Filter and aggregate columnar data | [Example](https://github.com/Lakehouse-Typescript/velox-typescript#compare-results-across-engines) |

### DataFrames and sketches

| Package | What to try | Command or example |
| --- | --- | --- |
| [`daft-typescript`](https://github.com/Lakehouse-Typescript/daft-typescript#quick-start) | Search images with a lazy DataFrame | [Example](https://github.com/Lakehouse-Typescript/daft-typescript#reuse-an-export) |
| [`datasketches`](https://github.com/Lakehouse-Typescript/datasketches#quick-start) | Estimate counts and quantiles from streams | [Example](https://github.com/Lakehouse-Typescript/datasketches#summarize-a-batch-of-predictions) |
| [`pandas-typescript`](https://github.com/Lakehouse-Typescript/pandas-typescript#quick-start) | Join, group and analyze tabular data | [Example](https://github.com/Lakehouse-Typescript/pandas-typescript#keep-sql-column-names) |
| [`polars-typescript`](https://github.com/Lakehouse-Typescript/polars-typescript#quick-start) | Build eager and lazy DataFrame queries | [Example](https://github.com/Lakehouse-Typescript/polars-typescript#compare-two-execution-paths) |
| [`spark-typescript`](https://github.com/Lakehouse-Typescript/spark-typescript#quick-start) | Transform data across partitions | [Example](https://github.com/Lakehouse-Typescript/spark-typescript#read-a-table-from-two-engines) |

## Databases and messaging

### Databases and key-value stores

| Package | What to try | Command or example |
| --- | --- | --- |
| [`@lakehouse-typescript/cassandra-typescript`](https://github.com/Lakehouse-Typescript/cassandra-typescript#quick-start) (source) | Store and query partitioned data with CQL | [`cassandra`](https://github.com/Lakehouse-Typescript/cassandra-typescript#command-line) |
| [`etcd-typescript`](https://github.com/Lakehouse-Typescript/etcd-typescript#quick-start) | Run an etcd member and store keys | [`etcd`](https://github.com/Lakehouse-Typescript/etcd-typescript#command-line) |
| [`foundationdb-typescript`](https://github.com/Lakehouse-Typescript/foundationdb-typescript#quick-start) | Apply related key changes in one transaction | [`foundationdb-ts`](https://github.com/Lakehouse-Typescript/foundationdb-typescript#command-line) |
| [`kudu-typescript`](https://github.com/Lakehouse-Typescript/kudu-typescript#quick-start) | Update keyed rows and read Kudu snapshots | [`kudu-ts`](https://github.com/Lakehouse-Typescript/kudu-typescript#command-line) |
| [`mongodb-typescript`](https://github.com/Lakehouse-Typescript/mongodb-typescript#quick-start) (source) | Store documents and serve MongoDB clients | [`mongodb`](https://github.com/Lakehouse-Typescript/mongodb-typescript#command-line) |
| [`mysql-database-typescript`](https://github.com/Lakehouse-Typescript/mysql-database#quick-start) | Run SQL in a local MySQL database | [`mysql-database`](https://github.com/Lakehouse-Typescript/mysql-database#command-line) |
| `neo4j-typescript` (local checkout) | Query a graph with Cypher | `neo4j` |
| [`neon-typescript`](https://github.com/Lakehouse-Typescript/neon-typescript#quick-start) | Preview SQL changes on a database branch | [`neon-local`](https://github.com/Lakehouse-Typescript/neon-typescript#command-line) |
| [`postgres-database`](https://github.com/Lakehouse-Typescript/postgres-database#quick-start) | Embed PostgreSQL or serve wire clients | [`postgres-database`, `initdb`](https://github.com/Lakehouse-Typescript/postgres-database#command-line) |
| [`rocksdb-typescript`](https://github.com/Lakehouse-Typescript/rocksdb-typescript#quick-start) | Scan ordered keys and read snapshots | [`rocksdb-ts`](https://github.com/Lakehouse-Typescript/rocksdb-typescript#command-line) |
| [`sqlite-typescript`](https://github.com/Lakehouse-Typescript/sqlite-typescript#try-it-locally) | Query SQLite files from Node.js or a browser | [`sqlite-ts`](https://github.com/Lakehouse-Typescript/sqlite-typescript#command-line) |

### Wire protocols and RPC

| Package | What to try | Command or example |
| --- | --- | --- |
| [`dubbo-typescript`](https://github.com/Lakehouse-Typescript/dubbo-typescript#run-locally) | Generate and call Dubbo Triple services | [`dubbo-typescript`, `protoc-gen-dubbo-ts`](https://github.com/Lakehouse-Typescript/dubbo-typescript#command-line) |
| [`@lakehouse-typescript/grpc`](https://github.com/Lakehouse-Typescript/grpc-typescript#try-it-locally) | Generate gRPC services from Protobuf | [`grpc-typescript`, `protoc-gen-grpc-ts`](https://github.com/Lakehouse-Typescript/grpc-typescript#command-line) |
| [`mysql-protocol`](https://github.com/Lakehouse-Typescript/mysql-protocol#quick-start) | Query MySQL and stream binary log changes | [Example](https://github.com/Lakehouse-Typescript/mysql-protocol#keep-duplicate-column-names) |
| [`postgres-protocol`](https://github.com/Lakehouse-Typescript/postgres-protocol#quick-start) | Send PostgreSQL queries and stream changes | [Example](https://github.com/Lakehouse-Typescript/postgres-protocol#check-a-parameter-round-trip) |
| [`redis-platform`](https://github.com/Lakehouse-Typescript/redis-platform#quick-start) | Encode RESP values and pipeline Redis requests | [Example](https://github.com/Lakehouse-Typescript/redis-platform#cache-a-database-row) |

### Full-text and vector search

| Package | What to try | Command or example |
| --- | --- | --- |
| [`elasticsearch-typescript`](https://github.com/Lakehouse-Typescript/elasticsearch-typescript#quick-start) | Index documents and search over HTTP | [`elasticsearch`](https://github.com/Lakehouse-Typescript/elasticsearch-typescript#command-line) |
| [`faiss-typescript`](https://github.com/Lakehouse-Typescript/faiss-typescript#start-with-exact-search) | Find nearest neighbors in dense vectors | [Example](https://github.com/Lakehouse-Typescript/faiss-typescript#combine-text-and-vector-matches) |
| [`lakesearch`](https://github.com/Lakehouse-Typescript/lakesearch-typescript#try-it) | Combine full-text and vector rankings | [`lakesearch`](https://github.com/Lakehouse-Typescript/lakesearch-typescript#query-from-the-command-line) |
| [`lance-typescript`](https://github.com/Lakehouse-Typescript/lance-typescript#quick-start) | Search vectors in a columnar dataset | [Example](https://github.com/Lakehouse-Typescript/lance-typescript#verify-a-nearest-neighbor) |
| [`lucene-typescript`](https://github.com/Lakehouse-Typescript/lucene-typescript#run-locally) | Index text and explain ranked results | [Example](https://github.com/Lakehouse-Typescript/lucene-typescript#add-semantic-matches) |
| [`qdrant-typescript`](https://github.com/Lakehouse-Typescript/qdrant-typescript#quick-start) | Search collections by vector and filter | [`qdrant-ts`](https://github.com/Lakehouse-Typescript/qdrant-typescript#command-line) |

## Infrastructure and services

### Containers, networks and identity

| Package | What to try | Command or example |
| --- | --- | --- |
| [`argocd-typescript`](https://github.com/Lakehouse-Typescript/argocd#quick-start) | Sync Kubernetes applications from Git | [`argocd`](https://github.com/Lakehouse-Typescript/argocd#command-line) |
| [`containerd-typescript`](https://github.com/Lakehouse-Typescript/containerd-typescript#quick-start) | Run a container daemon and manage its content | [`containerd`, `ctr`](https://github.com/Lakehouse-Typescript/containerd-typescript#command-line) |
| [`docker-typescript`](https://github.com/Lakehouse-Typescript/docker-typescript#quick-start) | Run a Docker Engine API daemon | [`dockerd-ts`](https://github.com/Lakehouse-Typescript/docker-typescript#command-line) |
| [`envoy-typescript`](https://github.com/Lakehouse-Typescript/envoy-typescript#quick-start) | Proxy HTTP traffic to an upstream service | [`envoy`](https://github.com/Lakehouse-Typescript/envoy-typescript#command-line) |
| [`helm-typescript`](https://github.com/Lakehouse-Typescript/helm-typescript#quick-start) | Render and check Kubernetes charts | [`helm`](https://github.com/Lakehouse-Typescript/helm-typescript#command-line) |
| [`httpd-typescript`](https://github.com/Lakehouse-Typescript/httpd-typescript#quick-start) | Serve files and route HTTP requests | [`httpd`](https://github.com/Lakehouse-Typescript/httpd-typescript#command-line) |
| [`istio-typescript`](https://github.com/Lakehouse-Typescript/istio-typescript#quick-start) | Analyze mesh routes and configure a proxy | [`istio`](https://github.com/Lakehouse-Typescript/istio-typescript#command-line) |
| [`keycloak-protocol`](https://github.com/Lakehouse-Typescript/keycloak-typescript#quick-start) | Run an identity server and sign users in | [`keycloak`](https://github.com/Lakehouse-Typescript/keycloak-typescript#command-line) |
| [`kubernetes-typescript`](https://github.com/Lakehouse-Typescript/kubernetes-typescript#quick-start) | Manage a Kubernetes control plane | [`kubernetes-ts`, `kubectl`](https://github.com/Lakehouse-Typescript/kubernetes-typescript#command-line) |
| [`minikube`](https://github.com/Lakehouse-Typescript/minikube#quick-start) | Start a local Kubernetes cluster | [`minikube`](https://github.com/Lakehouse-Typescript/minikube#command-line) |
| [`nginx-typescript`](https://github.com/Lakehouse-Typescript/nginx-typescript#quick-start) | Check and serve an NGINX configuration | [`nginx-ts`](https://github.com/Lakehouse-Typescript/nginx-typescript#command-line) |
| [`tailscale-typescript`](https://github.com/Lakehouse-Typescript/tailscale-typescript#quick-start) | Connect local peers and inspect network operations | [`tailscale`](https://github.com/Lakehouse-Typescript/tailscale-typescript#command-line) |
| [`terraform-typescript`](https://github.com/Lakehouse-Typescript/terraform-typescript#quick-start) | Plan and apply infrastructure changes | [`terraform`](https://github.com/Lakehouse-Typescript/terraform-typescript#command-line) |
| [`vault-typescript`](https://github.com/Lakehouse-Typescript/vault-typescript#quick-start) | Run a secrets server and inspect its status | [`vault`](https://github.com/Lakehouse-Typescript/vault-typescript#command-line) |

### Monitoring and lineage

| Package | What to try | Command or example |
| --- | --- | --- |
| [`grafana-typescript`](https://github.com/Lakehouse-Typescript/grafana-typescript#quick-start) | Serve dashboards and check their data sources | [`grafana`](https://github.com/Lakehouse-Typescript/grafana-typescript#command-line) |
| [`marquez-typescript`](https://github.com/Lakehouse-Typescript/marquez-typescript#quick-start) | Inspect job and dataset lineage | [`marquez`](https://github.com/Lakehouse-Typescript/marquez-typescript#command-line) |
| [`openlineage`](https://github.com/Lakehouse-Typescript/openlineage-typescript#quick-start) | Emit metadata about dataset reads and writes | [Example](https://github.com/Lakehouse-Typescript/openlineage-typescript#look-up-the-recorded-job) |
| [`opentelemetry-typescript`](https://github.com/Lakehouse-Typescript/opentelemetry-typescript#quick-start) | Collect traces, metrics and logs | [`opentelemetry`](https://github.com/Lakehouse-Typescript/opentelemetry-typescript#command-line) |
| [`prometheus-ts`](https://github.com/Lakehouse-Typescript/prometheus-ts#quick-start) | Scrape metrics and query time series | [`prometheus`, `promtool`](https://github.com/Lakehouse-Typescript/prometheus-ts#command-line) |
| [`snowflake-analytics`](https://github.com/Lakehouse-Typescript/snowflake-analytics#quick-start) | Compile warehouse and query reports | [`snowflake-analytics`](https://github.com/Lakehouse-Typescript/snowflake-analytics#command-line) |

### Execution environments

| Package | What to try | Command or example |
| --- | --- | --- |
| [`evm-typescript`](https://github.com/Lakehouse-Typescript/evm-typescript#quick-start) | Inspect and run EVM bytecode | [`evm-ts`](https://github.com/Lakehouse-Typescript/evm-typescript#use-the-cli-in-another-project) |
| [`linux-typescript`](https://github.com/Lakehouse-Typescript/linux-typescript#quick-start) | Run Linux programs in a TypeScript kernel | [`linux`](https://github.com/Lakehouse-Typescript/linux-typescript#command-line) |
| [`openshell-typescript`](https://github.com/Lakehouse-Typescript/openshell-typescript#quick-start) | Run a command in a local sandbox | [`openshell-ts`](https://github.com/Lakehouse-Typescript/openshell-typescript#command-line) |
| [`svm-typescript`](https://github.com/Lakehouse-Typescript/svm-typescript#quick-start) | Simulate transfers and inspect program execution | [`svm-ts`](https://github.com/Lakehouse-Typescript/svm-typescript#command-line) |

### Development tools

| Package | What to try | Command or example |
| --- | --- | --- |
| [`claude-typescript`](https://github.com/Lakehouse-Typescript/claude-typescript#quick-start) | Review a repository from the terminal | [`claude-ts`](https://github.com/Lakehouse-Typescript/claude-typescript#command-line) |
| [`git-typescript`](https://github.com/Lakehouse-Typescript/git-typescript#quick-start) | Read Git history and compare changes | [`git-ts`](https://github.com/Lakehouse-Typescript/git-typescript#command-line) |
| [`lakehouse-mcp`](https://github.com/Lakehouse-Typescript/lakehouse-mcp#quick-start) | Explore an Iceberg catalog through MCP | [`lakehouse-mcp`](https://github.com/Lakehouse-Typescript/lakehouse-mcp#connect-your-catalog) |
| [`symphony-typescript`](https://github.com/Lakehouse-Typescript/symphony-typescript#quick-start) | Run and inspect a local workflow | [`symphony`](https://github.com/Lakehouse-Typescript/symphony-typescript#command-line) |

### Applications and payments

| Package | What to try | Command or example |
| --- | --- | --- |
| [`fineract-typescript`](https://github.com/Lakehouse-Typescript/fineract-typescript#quick-start) | Manage a loan and its repayment schedule | [`fineract-typescript`](https://github.com/Lakehouse-Typescript/fineract-typescript#command-line) |
| [`moltbook-mastodon`](https://github.com/Lakehouse-Typescript/moltbook-mastodon#quick-start) | Run a local social network | [`moltbook-mastodon`](https://github.com/Lakehouse-Typescript/moltbook-mastodon#command-line) |
| [`x402-typescript`](https://github.com/Lakehouse-Typescript/x402-typescript#quick-start) | Check payment integrations for HTTP endpoints | [`x402`](https://github.com/Lakehouse-Typescript/x402-typescript#command-line) |

## Analytics and machine learning

### Training and inference

| Package | What to try | Command or example |
| --- | --- | --- |
| [`langchain-typescript`](https://github.com/Lakehouse-Typescript/langchain-typescript#quick-start) | Search documents and stream a model reply | [Example](https://github.com/Lakehouse-Typescript/langchain-typescript#read-a-streamed-reply) |
| [`litellm-typescript`](https://github.com/Lakehouse-Typescript/litellm-typescript#quick-start) | Route model requests through a gateway | [`litellm-ts`](https://github.com/Lakehouse-Typescript/litellm-typescript#command-line) |
| [`mlflow-typescript`](https://github.com/Lakehouse-Typescript/mlflow-typescript#quick-start) | Track runs and serve registered models | [`mlflow`](https://github.com/Lakehouse-Typescript/mlflow-typescript#command-line) |
| [`ollama-typescript`](https://github.com/Lakehouse-Typescript/ollama-typescript#quick-start) | Run language models on a local server | [`ollama`](https://github.com/Lakehouse-Typescript/ollama-typescript#command-line) |
| [`omnigent-typescript`](https://github.com/Lakehouse-Typescript/omnigent-typescript#try-it-offline) | Save and resume local model sessions | [`omnigent-typescript`](https://github.com/Lakehouse-Typescript/omnigent-typescript#command-line) |
| [`onnx-typescript`](https://github.com/Lakehouse-Typescript/onnx-typescript#try-the-classifier) | Inspect and execute ONNX graphs | [`onnx-ts`](https://github.com/Lakehouse-Typescript/onnx-typescript#inspect-and-validate-a-file) |
| [`pytorch-typescript`](https://github.com/Lakehouse-Typescript/pytorch-typescript#quick-start) | Train a neural network with typed arrays | [Example](https://github.com/Lakehouse-Typescript/pytorch-typescript#pass-a-tensor-to-another-library) |
| [`sklearn-typescript`](https://github.com/Lakehouse-Typescript/sklearn-typescript#quick-start) | Train and reload a classification pipeline | [Example](https://github.com/Lakehouse-Typescript/sklearn-typescript#score-a-revised-delivery) |
| [`vllm-typescript`](https://github.com/Lakehouse-Typescript/vllm-typescript#quick-start) | Run and serve local language models | [`vllm`](https://github.com/Lakehouse-Typescript/vllm-typescript#command-line) |
| [`xgboost-typescript`](https://github.com/Lakehouse-Typescript/xgboost-typescript#quick-start) | Train boosted trees and explain predictions | [Example](https://github.com/Lakehouse-Typescript/xgboost-typescript#compare-input-formats) |

### Mathematics and finance

| Package | What to try | Command or example |
| --- | --- | --- |
| [`alphaproof-typescript`](https://github.com/Lakehouse-Typescript/alphaproof-typescript#quick-start) | Check a proposed Lean proof | [`alphaproof-ts`](https://github.com/Lakehouse-Typescript/alphaproof-typescript#command-line) |
| [`alphatensor-typescript`](https://github.com/Lakehouse-Typescript/alphatensor-typescript#quick-start) | Verify matrix multiplication algorithms | [`alphatensor-ts`](https://github.com/Lakehouse-Typescript/alphatensor-typescript#command-line) |
| [`eureqa-typescript`](https://github.com/Lakehouse-Typescript/eureqa-typescript#quick-start) | Fit equations to measured data | [`eureqa-ts`](https://github.com/Lakehouse-Typescript/eureqa-typescript#command-line) |
| [`lean-typescript`](https://github.com/Lakehouse-Typescript/lean-typescript#quick-start) | Check Lean expressions and proofs | [`lean-ts`](https://github.com/Lakehouse-Typescript/lean-typescript#command-line) |
| [`numpy-typescript`](https://github.com/Lakehouse-Typescript/numpy-typescript#quick-start) | Fit a model with multidimensional arrays | [Example](https://github.com/Lakehouse-Typescript/numpy-typescript#check-a-reversed-view) |
| [`quantlib-typescript`](https://github.com/Lakehouse-Typescript/quantlib-typescript#quick-start) | Price instruments and calculate implied volatility | [`quantlib-ts`](https://github.com/Lakehouse-Typescript/quantlib-typescript#command-line) |
| [`scipy-typescript`](https://github.com/Lakehouse-Typescript/scipy-typescript#quick-start) | Solve equations and fit numerical models | [Example](https://github.com/Lakehouse-Typescript/scipy-typescript#check-a-solution-by-substitution) |
| [`sympy-typescript`](https://github.com/Lakehouse-Typescript/sympy-typescript#quick-start) | Differentiate expressions and solve equations | [`sympy-ts`](https://github.com/Lakehouse-Typescript/sympy-typescript#command-line) |

### Scientific computing and simulation

| Package | What to try | Command or example |
| --- | --- | --- |
| [`alphafold-typescript`](https://github.com/Lakehouse-Typescript/alphafold-typescript#quick-start) | Read confidence scores from existing predictions | [`alphafold-ts`](https://github.com/Lakehouse-Typescript/alphafold-typescript#command-line) |
| [`alphaqubit-typescript`](https://github.com/Lakehouse-Typescript/alphaqubit-typescript#quick-start) | Decode surface code measurements | [`alphaqubit-ts`](https://github.com/Lakehouse-Typescript/alphaqubit-typescript#command-line) |
| [`mujoco-typescript`](https://github.com/Lakehouse-Typescript/mujoco-typescript#quick-start) | Simulate articulated bodies from XML | [`mujoco-ts`](https://github.com/Lakehouse-Typescript/mujoco-typescript#command-line) |
| [`openfoam-typescript`](https://github.com/Lakehouse-Typescript/openfoam-typescript#run-locally) | Simulate flow and heat transport | [`foam-ts`](https://github.com/Lakehouse-Typescript/openfoam-typescript#command-line) |
| [`rapier-typescript`](https://github.com/Lakehouse-Typescript/rapier-typescript#try-it-locally) | Simulate rigid bodies and contacts | [Example](https://github.com/Lakehouse-Typescript/rapier-typescript#compare-two-collisions) |
| [`rdkit-typescript`](https://github.com/Lakehouse-Typescript/rdkit-typescript#quick-start) | Inspect molecules and search a collection | [`rdkit-ts`](https://github.com/Lakehouse-Typescript/rdkit-typescript#command-line) |

### Geospatial analysis

| Package | What to try | Command or example |
| --- | --- | --- |
| [`geos-typescript`](https://github.com/Lakehouse-Typescript/geos-typescript#quick-start) | Intersect parcels and index geometries | [Example](https://github.com/Lakehouse-Typescript/geos-typescript#check-the-measurement-units) |
| [`gis-typescript`](https://github.com/Lakehouse-Typescript/gis-typescript#quick-start) | Measure distances and join spatial data | [`gis-ts`](https://github.com/Lakehouse-Typescript/gis-typescript#command-line) |

## Graphics and media

### Browser, layout and typography

| Package | What to try | Command or example |
| --- | --- | --- |
| [`browser-typescript`](https://github.com/Lakehouse-Typescript/browser-typescript#quick-start) | Inspect layout and capture web pages | [`browser-ts`](https://github.com/Lakehouse-Typescript/browser-typescript#command-line) |
| [`canvas-typescript`](https://github.com/Lakehouse-Typescript/canvas-typescript#quick-start) | Draw charts with the Canvas 2D API | [Example](https://github.com/Lakehouse-Typescript/canvas-typescript#check-label-placement) |
| [`compositor-typescript`](https://github.com/Lakehouse-Typescript/compositor-typescript#quick-start) | Compose 2D layers and pick objects | [Example](https://github.com/Lakehouse-Typescript/compositor-typescript#check-the-hit-area) |
| [`css-fragmentation-typescript`](https://github.com/Lakehouse-Typescript/css-fragmentation-typescript#quick-start) | Split measured text across pages and columns | [Example](https://github.com/Lakehouse-Typescript/css-fragmentation-typescript#test-a-page-break) |
| [`filter-effects-typescript`](https://github.com/Lakehouse-Typescript/filter-effects-typescript#quick-start) | Apply CSS filters to RGBA pixels | [Example](https://github.com/Lakehouse-Typescript/filter-effects-typescript#check-the-order-of-filters) |
| [`font-loading-typescript`](https://github.com/Lakehouse-Typescript/font-loading-typescript#quick-start) | Load and select font faces from CSS | [Example](https://github.com/Lakehouse-Typescript/font-loading-typescript#measure-the-selected-face) |
| [`text-layout-typescript`](https://github.com/Lakehouse-Typescript/text-layout-typescript#quick-start) | Shape and wrap multilingual text | [Example](https://github.com/Lakehouse-Typescript/text-layout-typescript#check-a-label-at-two-widths) |
| [`web-animations-typescript`](https://github.com/Lakehouse-Typescript/web-animations-typescript#quick-start) | Sample CSS animations at a chosen time | [Example](https://github.com/Lakehouse-Typescript/web-animations-typescript#check-the-direction-of-travel) |

### Images, video and 3D

| Package | What to try | Command or example |
| --- | --- | --- |
| [`blender-typescript`](https://github.com/Lakehouse-Typescript/blender-typescript#quick-start) | Convert scenes and render frames | [`blender-ts`](https://github.com/Lakehouse-Typescript/blender-typescript#command-line) |
| [`cad-typescript`](https://github.com/Lakehouse-Typescript/cad-typescript#quick-start) | Measure and export parametric solids | [`cad-ts`](https://github.com/Lakehouse-Typescript/cad-typescript#command-line) |
| [`ffmpeg-typescript`](https://github.com/Lakehouse-Typescript/ffmpeg-typescript#quick-start) | Convert media and inspect stream metadata | [`ffmpeg-ts`, `ffprobe-ts`](https://github.com/Lakehouse-Typescript/ffmpeg-typescript#command-line) |
| [`imagemagick-typescript`](https://github.com/Lakehouse-Typescript/imagemagick-typescript#quick-start) | Transform images and inspect dimensions | [`magick-ts`](https://github.com/Lakehouse-Typescript/imagemagick-typescript#command-line) |
| [`opencv-typescript`](https://github.com/Lakehouse-Typescript/opencv-typescript#quick-start) | Inspect images and extract edges | [`opencv-ts`](https://github.com/Lakehouse-Typescript/opencv-typescript#command-line) |
| [`pdf-typescript`](https://github.com/Lakehouse-Typescript/pdf-typescript#quick-start) | Create PDFs from drawing commands | [`pdf-ts`](https://github.com/Lakehouse-Typescript/pdf-typescript#json-cli) |
| [`skia-typescript`](https://github.com/Lakehouse-Typescript/skia-typescript#quick-start) | Render SVG and draw raster images | [`skia-ts`](https://github.com/Lakehouse-Typescript/skia-typescript#command-line) |
| [`svg-typescript`](https://github.com/Lakehouse-Typescript/svg-typescript#quick-start) | Render SVG to PNG or vector PDF | [`svg-ts`](https://github.com/Lakehouse-Typescript/svg-typescript#command-line) |
| [`unreal-engine-typescript`](https://github.com/Lakehouse-Typescript/unreal-engine-typescript#race-at-monaco-and-monza) | Build and inspect an interactive 3D level | [`unreal-ts`](https://github.com/Lakehouse-Typescript/unreal-engine-typescript#command-line) |

## Shared workflow

[`lakehouse-kafka`](https://github.com/Lakehouse-Typescript/lakehouse-kafka)
connects the streaming and table-format packages. Its [local workflow guide](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/docs/local-workflow.md)
walks through Kafka, an Iceberg REST catalog, and Iceberg and Delta sinks.
