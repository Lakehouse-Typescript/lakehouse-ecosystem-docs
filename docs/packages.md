---
title: "Lakehouse package and command directory"
description: "Find a package by task, open its quick start and try a command or library example. Explore streaming, SQL, storage, infrastructure, scientific computing and graphics."
---

# Package map

Choose a package to open its quick start. Use [Run a demo](#run-a-demo) to try a local build,
or follow a command or library example for the next step. For a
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

## Run a demo

Choose a package below to check its runtime and setup steps. **Demo** opens the source for the example. In the package checkout, install dependencies with `npm ci`, then run `npm run demo`. The command builds the project and runs its example.

For a first run, try [SQLite](https://github.com/Lakehouse-Typescript/sqlite-typescript#run-the-example-locally). The report groups three orders by city and prints `Oslo 2600` and `Paris 2100` in cents. Next, try [DuckDB](https://github.com/Lakehouse-Typescript/duckdb-typescript#run-the-example-locally) to compare a similar query in whole units.

For examples that use a running service, follow the package’s quick start for ports, credentials and shutdown steps.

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
| [`automq-typescript`](https://github.com/Lakehouse-Typescript/automq-typescript#try-a-restart) | Resume a Kafka broker from a shared log · [Demo](https://github.com/Lakehouse-Typescript/automq-typescript/blob/main/examples/orders.mjs) | [`automq-typescript`](https://github.com/Lakehouse-Typescript/automq-typescript#start-a-kafka-endpoint) |
| [`beam-typescript`](https://github.com/Lakehouse-Typescript/beam-typescript#quick-start) | Group events and update late totals · [Demo](https://github.com/Lakehouse-Typescript/beam-typescript/tree/main/examples) | [Example](https://github.com/Lakehouse-Typescript/beam-typescript#resume-a-file-pipeline) |
| [`camel-typescript`](https://github.com/Lakehouse-Typescript/camel-typescript#quick-start) | Route messages through integration steps · [Demo](https://github.com/Lakehouse-Typescript/camel-typescript/blob/main/examples/orders.ts) | [`camel-ts`](https://github.com/Lakehouse-Typescript/camel-typescript#command-line) |
| [`chronon-typescript`](https://github.com/Lakehouse-Typescript/chronon-typescript#quick-start) | Calculate features at observation time · [Demo](https://github.com/Lakehouse-Typescript/chronon-typescript/blob/main/examples/churn.mjs) | [`chronon`](https://github.com/Lakehouse-Typescript/chronon-typescript#command-line) |
| [`debezium`](https://github.com/Lakehouse-Typescript/debezium#quick-start) | Capture database changes and save offsets | [`debezium`](https://github.com/Lakehouse-Typescript/debezium#command-line) |
| [`fluss-typescript`](https://github.com/Lakehouse-Typescript/fluss-typescript#try-an-order-update) | Read order updates from a snapshot cursor · [Demo](https://github.com/Lakehouse-Typescript/fluss-typescript/blob/main/examples/orders.mjs) | [`fluss-typescript`](https://github.com/Lakehouse-Typescript/fluss-typescript#run-the-service) |
| [`iggy-typescript`](https://github.com/Lakehouse-Typescript/iggy-typescript#try-it-locally) | Resume an event stream at the next offset · [Demo](https://github.com/Lakehouse-Typescript/iggy-typescript/blob/main/examples/orders.mjs) | [`iggy-typescript`](https://github.com/Lakehouse-Typescript/iggy-typescript#run-the-server) |
| [`kafka-platform`](https://github.com/Lakehouse-Typescript/kafka-platform#quick-start) | Run a Kafka broker and exchange records · [Demo](https://github.com/Lakehouse-Typescript/kafka-platform/blob/main/examples/quickstart.mjs) | [`kafka-server`, `kafka-topics`](https://github.com/Lakehouse-Typescript/kafka-platform#command-line) |
| [`lakehouse-kafka`](https://github.com/Lakehouse-Typescript/lakehouse-kafka#quick-start-iceberg) | Write Kafka records to Iceberg and Delta | [Example](https://github.com/Lakehouse-Typescript/lakehouse-kafka#check-a-restart) |
| [`nats-typescript`](https://github.com/Lakehouse-Typescript/nats-typescript#try-it-locally) | Publish messages and resume JetStream consumers · [Demo](https://github.com/Lakehouse-Typescript/nats-typescript/blob/main/examples/orders.mjs) | [`nats-typescript`](https://github.com/Lakehouse-Typescript/nats-typescript#command-line) |
| [`olake-typescript`](https://github.com/Lakehouse-Typescript/olake-typescript#try-a-restart) | Replicate SQLite changes to Iceberg · [Demo](https://github.com/Lakehouse-Typescript/olake-typescript/blob/main/examples/recovery.mjs) | [`olake`](https://github.com/Lakehouse-Typescript/olake-typescript#copy-a-table-from-the-cli) |
| [`pulsar-typescript`](https://github.com/Lakehouse-Typescript/pulsar-typescript#try-a-restart) | Redeliver an unacknowledged order after restart · [Demo](https://github.com/Lakehouse-Typescript/pulsar-typescript/blob/main/examples/orders.mjs) | [`pulsar-typescript`](https://github.com/Lakehouse-Typescript/pulsar-typescript#start-the-broker) |
| [`rabbitmq-typescript`](https://github.com/Lakehouse-Typescript/rabbitmq-typescript#quick-start) | Publish and consume AMQP messages | [Example](https://github.com/Lakehouse-Typescript/rabbitmq-typescript#compare-delivery-after-a-restart) |
| [`redpanda-typescript`](https://github.com/Lakehouse-Typescript/redpanda-typescript#try-it-locally) | Read committed events after a leader change · [Demo](https://github.com/Lakehouse-Typescript/redpanda-typescript/blob/main/examples/orders.mjs) | [`redpanda-typescript`](https://github.com/Lakehouse-Typescript/redpanda-typescript#start-a-server) |
| [`rocketmq-typescript`](https://github.com/Lakehouse-Typescript/rocketmq-typescript#try-a-payment-recovery) | Recover a payment and retry delivery · [Demo](https://github.com/Lakehouse-Typescript/rocketmq-typescript/blob/main/examples/orders.mjs) | [`rocketmq-typescript`](https://github.com/Lakehouse-Typescript/rocketmq-typescript#run-a-broker) |
| [`seatunnel-typescript`](https://github.com/Lakehouse-Typescript/seatunnel-typescript#quick-start) | Validate and run a data transfer job · [Demo](https://github.com/Lakehouse-Typescript/seatunnel-typescript/tree/main/examples) | [`seatunnel-ts`](https://github.com/Lakehouse-Typescript/seatunnel-typescript#command-line) |
| [`sling-typescript`](https://github.com/Lakehouse-Typescript/sling-typescript#try-it-locally) | Load CSV changes into SQLite and export Parquet · [Demo](https://github.com/Lakehouse-Typescript/sling-typescript/blob/main/examples/demo.mjs) | [`sling`](https://github.com/Lakehouse-Typescript/sling-typescript#use-the-cli) |
| [`tableflow`](https://github.com/Lakehouse-Typescript/tableflow#quick-start) | Materialize a Kafka topic as a table | [`tableflow`](https://github.com/Lakehouse-Typescript/tableflow#command-line) |
| [`transferia-typescript`](https://github.com/Lakehouse-Typescript/transferia-typescript#try-a-restart) | Resume a transfer midway through a message · [Demo](https://github.com/Lakehouse-Typescript/transferia-typescript/blob/main/examples/recovery.mjs) | [`transferia`](https://github.com/Lakehouse-Typescript/transferia-typescript#transfer-a-snapshot-and-its-changes) |
| [`zerobus-typescript`](https://github.com/Lakehouse-Typescript/zerobus-typescript#quick-start) | Ingest records over HTTP and gRPC · [Demo](https://github.com/Lakehouse-Typescript/zerobus-typescript/blob/main/examples/orders.mjs) | [`zerobus`](https://github.com/Lakehouse-Typescript/zerobus-typescript#command-line) |

### Workflows, recovery and maintenance

| Package | What to try | Command or example |
| --- | --- | --- |
| [`airflow-typescript`](https://github.com/Lakehouse-Typescript/airflow-typescript#quick-start) | Schedule a DAG and inspect its tasks or [add a provider](https://github.com/Lakehouse-Typescript/airflow-typescript#add-a-provider) | [`airflow`](https://github.com/Lakehouse-Typescript/airflow-typescript#command-line) |
| [`bruin-typescript`](https://github.com/Lakehouse-Typescript/bruin-typescript#run-an-orders-pipeline) | Run a DuckDB pipeline and check order totals · [Demo](https://github.com/Lakehouse-Typescript/bruin-typescript/blob/main/examples/orders.mjs) | [`bruin-ts`](https://github.com/Lakehouse-Typescript/bruin-typescript#install-from-source) |
| [`enzyme-typescript`](https://github.com/Lakehouse-Typescript/enzyme-typescript#quick-start) | Refresh a materialized view incrementally · [Demo](https://github.com/Lakehouse-Typescript/enzyme-typescript/blob/main/examples/orders.mjs) | [`enzyme`](https://github.com/Lakehouse-Typescript/enzyme-typescript#command-line) |
| [`flink-typescript`](https://github.com/Lakehouse-Typescript/flink-typescript#quick-start) | Process event streams with keyed state · [Demo](https://github.com/Lakehouse-Typescript/flink-typescript/blob/main/examples/checkpoint-publication.mjs) | [Example](https://github.com/Lakehouse-Typescript/flink-typescript#recover-a-running-total) |
| [`lakebranch`](https://github.com/Lakehouse-Typescript/lakebranch-typescript#quick-start) | Review changes across Iceberg and Delta · [Demo](https://github.com/Lakehouse-Typescript/lakebranch-typescript/blob/main/examples/orders.mjs) | [`lakebranch`](https://github.com/Lakehouse-Typescript/lakebranch-typescript#command-line) |
| [`lakecheckpoints`](https://github.com/Lakehouse-Typescript/lakecheckpoints-typescript#try-a-restart) | Resume a batch after a partial delivery · [Demo](https://github.com/Lakehouse-Typescript/lakecheckpoints-typescript/blob/main/examples/readings.mjs) | [`lakecheckpoints`](https://github.com/Lakehouse-Typescript/lakecheckpoints-typescript#inspect-progress) |
| [`lakediff`](https://github.com/Lakehouse-Typescript/lakediff-typescript#try-the-orders-example) | Compare exports by key and exact value · [Demo](https://github.com/Lakehouse-Typescript/lakediff-typescript/blob/main/examples/demo.mjs) | [`lakediff`](https://github.com/Lakehouse-Typescript/lakediff-typescript#compare-json-lines) |
| [`lakeflow`](https://github.com/Lakehouse-Typescript/lakeflow-typescript#quick-start) | Run an incremental data pipeline · [Demo](https://github.com/Lakehouse-Typescript/lakeflow-typescript/blob/main/examples/orders.mts) | [`lakeflow`](https://github.com/Lakehouse-Typescript/lakeflow-typescript#command-line) |
| [`lakepilot`](https://github.com/Lakehouse-Typescript/lakepilot-typescript#quick-start) | Plan compaction and table maintenance · [Demo](https://github.com/Lakehouse-Typescript/lakepilot-typescript/blob/main/examples/orders.mjs) | [`lakepilot`](https://github.com/Lakehouse-Typescript/lakepilot-typescript#command-line) |
| [`lakereplay`](https://github.com/Lakehouse-Typescript/lakereplay-typescript#run-the-example) | Replay delivery failures from a saved seed · [Demo](https://github.com/Lakehouse-Typescript/lakereplay-typescript/blob/main/examples/readings.mjs) | [`lakereplay`](https://github.com/Lakehouse-Typescript/lakereplay-typescript#save-and-replay-a-schedule) |
| [`nextflow-typescript`](https://github.com/Lakehouse-Typescript/nextflow-typescript#quick-start) | Plan and resume a workflow · [Demo](https://github.com/Lakehouse-Typescript/nextflow-typescript/blob/main/examples/words.mjs) | [`nextflow-ts`](https://github.com/Lakehouse-Typescript/nextflow-typescript#command-line) |
| [`optima-typescript`](https://github.com/Lakehouse-Typescript/optima-typescript#quick-start) | Choose indexes for a query workload · [Demo](https://github.com/Lakehouse-Typescript/optima-typescript/blob/main/examples/orders.mts) | [`optima`](https://github.com/Lakehouse-Typescript/optima-typescript#command-line) |
| [`pekko-typescript`](https://github.com/Lakehouse-Typescript/pekko-typescript#quick-start) | Coordinate actors and recover their state · [Demo](https://github.com/Lakehouse-Typescript/pekko-typescript/blob/main/examples/bank.ts) | [Example](https://github.com/Lakehouse-Typescript/pekko-typescript#check-an-actor-after-a-restart) |
| [`ray-typescript`](https://github.com/Lakehouse-Typescript/ray-typescript#quick-start) | Run tasks and actors across workers · [Demo](https://github.com/Lakehouse-Typescript/ray-typescript/blob/main/examples/demo.ts) | [`ray`](https://github.com/Lakehouse-Typescript/ray-typescript#command-line) |
| [`risingwave`](https://github.com/Lakehouse-Typescript/risingwave#quick-start) | Maintain SQL views over changing data · [Demo](https://github.com/Lakehouse-Typescript/risingwave/blob/main/examples/quickstart.mts) | [`risingwave`](https://github.com/Lakehouse-Typescript/risingwave#command-line) |
| [`temporal-typescript`](https://github.com/Lakehouse-Typescript/temporal-typescript#quick-start) | Run durable workflows with persistent history | [`temporal`](https://github.com/Lakehouse-Typescript/temporal-typescript#command-line) |

## Table formats and data files

### Tables and catalogs

| Package | What to try | Command or example |
| --- | --- | --- |
| [`delta-typescript`](https://github.com/Lakehouse-Typescript/delta-lake#quick-start) | Write versioned Delta tables | [`delta`](https://github.com/Lakehouse-Typescript/delta-lake#command-line) |
| [`ducklake-typescript`](https://github.com/Lakehouse-Typescript/ducklake-typescript#quick-start) | Keep Parquet snapshots in a SQL catalog · [Demo](https://github.com/Lakehouse-Typescript/ducklake-typescript/blob/main/examples/orders.ts) | [Example](https://github.com/Lakehouse-Typescript/ducklake-typescript#check-a-snapshot-across-sessions) |
| [`hive-metastore`](https://github.com/Lakehouse-Typescript/hive-metastore#quick-start) | Manage Hive metadata over Thrift | [`hive-metastore`](https://github.com/Lakehouse-Typescript/hive-metastore#command-line) |
| [`hudi-typescript`](https://github.com/Lakehouse-Typescript/hudi-typescript#quick-start) | Upsert records and read Hudi snapshots | [`hudi`](https://github.com/Lakehouse-Typescript/hudi-typescript#command-line) |
| [`iceberg-catalog`](https://github.com/Lakehouse-Typescript/iceberg-catalog#quick-start) | Serve an Iceberg REST catalog | [`iceberg-catalog`](https://github.com/Lakehouse-Typescript/iceberg-catalog#command-line) |
| [`iceberg-csharp`](https://github.com/Lakehouse-Typescript/iceberg-csharp#quick-start) | Inspect Iceberg metadata and rows from .NET | [`iceberg-cs`](https://github.com/Lakehouse-Typescript/iceberg-csharp#command-line) |
| [`iceberg-typescript`](https://github.com/Lakehouse-Typescript/iceberg-typescript#quickstart) | Create Iceberg tables and inspect snapshots · [Demo](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/examples/quickstart.mjs) | [`iceberg`](https://github.com/Lakehouse-Typescript/iceberg-typescript#command-line) |
| [`opensharing-typescript`](https://github.com/Lakehouse-Typescript/opensharing-typescript#quick-start) | Share tables and resume change feeds · [Demo](https://github.com/Lakehouse-Typescript/opensharing-typescript/blob/main/examples/orders.mjs) | [`opensharing`](https://github.com/Lakehouse-Typescript/opensharing-typescript#command-line) |
| [`paimon-typescript`](https://github.com/Lakehouse-Typescript/paimon-typescript#quick-start) | Track record versions in a Paimon table · [Demo](https://github.com/Lakehouse-Typescript/paimon-typescript/blob/main/examples/quickstart.mjs) | [`paimon`](https://github.com/Lakehouse-Typescript/paimon-typescript#command-line) |
| [`unity-catalog`](https://github.com/Lakehouse-Typescript/unity-catalog#quick-start) | Apply row filters and column masks · [Demo](https://github.com/Lakehouse-Typescript/unity-catalog/blob/main/examples/orders.mjs) | [`unity-catalog`](https://github.com/Lakehouse-Typescript/unity-catalog#command-line) |
| [`xtable-typescript`](https://github.com/Lakehouse-Typescript/xtable-typescript#quick-start) | Mirror metadata across table formats · [Demo](https://github.com/Lakehouse-Typescript/xtable-typescript/blob/main/examples/quickstart.mjs) | [`xtable`](https://github.com/Lakehouse-Typescript/xtable-typescript#command-line) |

### Columnar data, files and storage

| Package | What to try | Command or example |
| --- | --- | --- |
| [`adbc-typescript`](https://github.com/Lakehouse-Typescript/adbc-typescript#run-a-transfer) | Transfer Arrow batches between database drivers · [Demo](https://github.com/Lakehouse-Typescript/adbc-typescript/blob/main/examples/demo.mjs) | [Example](https://github.com/Lakehouse-Typescript/adbc-typescript#check-the-copy-by-key) |
| [`arrow-flight`](https://github.com/Lakehouse-Typescript/arrow-flight#quick-start) | Serve Arrow batches over Flight SQL · [Demo](https://github.com/Lakehouse-Typescript/arrow-flight/blob/main/examples/quickstart.mts) | [Example](https://github.com/Lakehouse-Typescript/arrow-flight#stream-a-sql-result) |
| [`arrow-typescript`](https://github.com/Lakehouse-Typescript/arrow-typescript#quick-start) | Build and read columnar IPC files · [Demo](https://github.com/Lakehouse-Typescript/arrow-typescript/blob/main/examples/quickstart.mjs) | [Example](https://github.com/Lakehouse-Typescript/arrow-typescript#query-the-same-file-twice) |
| [`avro-type`](https://github.com/Lakehouse-Typescript/avro-typescript#quick-start) | Encode Avro messages and container files · [Demo](https://github.com/Lakehouse-Typescript/avro-typescript/blob/main/examples/quickstart.mts) | [Example](https://github.com/Lakehouse-Typescript/avro-typescript#keep-large-ids-exact) |
| [`hadoop-typescript`](https://github.com/Lakehouse-Typescript/hadoop-typescript#quick-start) | Inspect files and run Hadoop jobs | [`hadoop-fs`, `hadoop-mapreduce`](https://github.com/Lakehouse-Typescript/hadoop-typescript#command-line) |
| [`luovell-typescript`](https://github.com/Lakehouse-Typescript/luovell-typescript#quick-start) | Read spreadsheets and export reports · [Demo](https://github.com/Lakehouse-Typescript/luovell-typescript/blob/main/examples/report.mjs) | [`luovell`](https://github.com/Lakehouse-Typescript/luovell-typescript#command-line) |
| [`opendal-typescript`](https://github.com/Lakehouse-Typescript/opendal-typescript#quick-start) | Read object ranges across storage backends · [Demo](https://github.com/Lakehouse-Typescript/opendal-typescript/blob/main/examples/quickstart.mjs) | [Example](https://github.com/Lakehouse-Typescript/opendal-typescript#reuse-an-open-file) |
| [`parquet-typescript`](https://github.com/Lakehouse-Typescript/parquet-typescript#quick-start) | Read selected columns and inspect GeoParquet · [Demo](https://github.com/Lakehouse-Typescript/parquet-typescript/blob/main/examples/quickstart.mjs) | [`geoparquet`](https://github.com/Lakehouse-Typescript/parquet-typescript#command-line) |
| [`s3-typescript`](https://github.com/Lakehouse-Typescript/s3-typescript#quick-start) | Serve S3 objects and verify stored data | [`s3`](https://github.com/Lakehouse-Typescript/s3-typescript#command-line) |
| [`seaweedfs-typescript`](https://github.com/Lakehouse-Typescript/seaweedfs-typescript#quick-start) | Store files by path or volume ID · [Demo](https://github.com/Lakehouse-Typescript/seaweedfs-typescript/blob/main/examples/quickstart.mjs) | [`seaweedfs`](https://github.com/Lakehouse-Typescript/seaweedfs-typescript#run-locally) |

### Schemas, contracts and quality

| Package | What to try | Command or example |
| --- | --- | --- |
| [`asyncapi-typescript`](https://github.com/Lakehouse-Typescript/asyncapi-typescript#try-it-locally) | Generate a client from an AsyncAPI document · [Demo](https://github.com/Lakehouse-Typescript/asyncapi-typescript/blob/main/examples/orders.mjs) | [`asyncapi-ts`](https://github.com/Lakehouse-Typescript/asyncapi-typescript#command-line) |
| [`buffers-protocol`](https://github.com/Lakehouse-Typescript/buffers-protocol#quick-start) | Compile Protobuf schemas and serialize records | [`buffers-protocol`, `protoc-gen-protobuf-typescript`](https://github.com/Lakehouse-Typescript/buffers-protocol#command-line) |
| [`cloudevents-typescript`](https://github.com/Lakehouse-Typescript/cloudevents-typescript#try-it-locally) | Carry one event over HTTP, Kafka and NATS · [Demo](https://github.com/Lakehouse-Typescript/cloudevents-typescript/blob/main/examples/orders.mjs) | [Example](https://github.com/Lakehouse-Typescript/cloudevents-typescript#check-an-event-across-transports) |
| [`data-contracts-typescript`](https://github.com/Lakehouse-Typescript/data-contracts-typescript#try-the-orders-example) | Validate rows and generate schemas from ODCS · [Demo](https://github.com/Lakehouse-Typescript/data-contracts-typescript/blob/main/examples/orders.mjs) | [`odcs`](https://github.com/Lakehouse-Typescript/data-contracts-typescript#use-the-cli) |
| [`deequ-typescript`](https://github.com/Lakehouse-Typescript/deequ-typescript#quick-start) | Check missing values and duplicate keys · [Demo](https://github.com/Lakehouse-Typescript/deequ-typescript/blob/main/examples/basic.ts) | [Example](https://github.com/Lakehouse-Typescript/deequ-typescript#verify-a-query-result) |
| [`great-expectations-typescript`](https://github.com/Lakehouse-Typescript/great-expectations-typescript#try-the-example) | Validate batches against expectation suites · [Demo](https://github.com/Lakehouse-Typescript/great-expectations-typescript/blob/main/examples/orders.mjs) | [`gx-ts`](https://github.com/Lakehouse-Typescript/great-expectations-typescript#run-a-suite-from-the-terminal) |
| [`laketypes`](https://github.com/Lakehouse-Typescript/laketypes-typescript#run-the-full-example) | Preserve integers, decimals and timestamps · [Demo](https://github.com/Lakehouse-Typescript/laketypes-typescript/blob/main/examples/demo.mjs) | [Example](https://github.com/Lakehouse-Typescript/laketypes-typescript#compare-two-exports) |
| [`openmetadata-typescript`](https://github.com/Lakehouse-Typescript/openmetadata-typescript#trace-order-quality-through-reports) | Follow a quality result into downstream reports · [Demo](https://github.com/Lakehouse-Typescript/openmetadata-typescript/blob/main/examples/demo.mjs) | [Example](https://github.com/Lakehouse-Typescript/openmetadata-typescript#trace-a-single-column) |
| [`schema-registry-kafka`](https://github.com/Lakehouse-Typescript/schema-registry-kafka#quick-start) | Register and evolve Kafka schemas | [`schema-registry-kafka`](https://github.com/Lakehouse-Typescript/schema-registry-kafka#command-line) |

## Query and interchange

### SQL engines and query plans

| Package | What to try | Command or example |
| --- | --- | --- |
| [`cedar-db`](https://github.com/Lakehouse-Typescript/cedar-db#quick-start) | Join trades to the latest available quote · [Demo](https://github.com/Lakehouse-Typescript/cedar-db/blob/main/examples/market.mjs) | [`cedar-db`](https://github.com/Lakehouse-Typescript/cedar-db#command-line) |
| [`clickhouse-typescript`](https://github.com/Lakehouse-Typescript/clickhouse-typescript#quick-start) | Run analytical SQL over MergeTree tables | [`npm start`](https://github.com/Lakehouse-Typescript/clickhouse-typescript#command-line) |
| [`datafusion-typescript`](https://github.com/Lakehouse-Typescript/datafusion-typescript#quick-start) | Query files with SQL and DataFrames · [Demo](https://github.com/Lakehouse-Typescript/datafusion-typescript/blob/main/examples/quickstart.mts) | [`datafusion`](https://github.com/Lakehouse-Typescript/datafusion-typescript#command-line) |
| [`dbt-typescript`](https://github.com/Lakehouse-Typescript/dbt-typescript#quick-start) | Build SQL models and inspect their dependencies | [`dbt`, `mf`](https://github.com/Lakehouse-Typescript/dbt-typescript#command-line) |
| [`doris-typescript`](https://github.com/Lakehouse-Typescript/doris-typescript#quick-start) | Aggregate or replace rows by key · [Demo](https://github.com/Lakehouse-Typescript/doris-typescript/blob/main/examples/sales.mjs) | [`doris-ts`](https://github.com/Lakehouse-Typescript/doris-typescript#command-line) |
| [`duckdb-typescript`](https://github.com/Lakehouse-Typescript/duckdb-typescript#quick-start) | Query local files and in-memory tables · [Demo](https://github.com/Lakehouse-Typescript/duckdb-typescript/blob/main/examples/orders.ts) | [`duckdb-ts`](https://github.com/Lakehouse-Typescript/duckdb-typescript#command-line) |
| [`firebolt-typescript`](https://github.com/Lakehouse-Typescript/firebolt-typescript#quick-start) | Accelerate repeated SQL aggregations · [Demo](https://github.com/Lakehouse-Typescript/firebolt-typescript/blob/main/examples/indexes.mjs) | [`firebolt-ts`](https://github.com/Lakehouse-Typescript/firebolt-typescript#command-line) |
| [`greptime-db`](https://github.com/Lakehouse-Typescript/greptime-db#quick-start) | Interpolate and query time series · [Demo](https://github.com/Lakehouse-Typescript/greptime-db/blob/main/examples/embedded.mjs) | [`greptime-db`](https://github.com/Lakehouse-Typescript/greptime-db#command-line) |
| [`iceberg-go-sql`](https://github.com/Lakehouse-Typescript/iceberg-go-sql#quick-start) | Query Iceberg tables from Go | [Example](https://github.com/Lakehouse-Typescript/iceberg-go-sql#compare-the-same-table-across-languages) |
| [`iceberg-sql`](https://github.com/Lakehouse-Typescript/iceberg-sql#quickstart) | Run parameterized SQL over Iceberg · [Demo](https://github.com/Lakehouse-Typescript/iceberg-sql/blob/main/examples/quickstart.mjs) | [Example](https://github.com/Lakehouse-Typescript/iceberg-sql#read-a-newer-snapshot) |
| [`ossie-typescript`](https://github.com/Lakehouse-Typescript/ossie-typescript#quick-start) | Define and query business metrics · [Demo](https://github.com/Lakehouse-Typescript/ossie-typescript/blob/main/examples/sales.mjs) | [`ossie`](https://github.com/Lakehouse-Typescript/ossie-typescript#command-line) |
| [`pinot-typescript`](https://github.com/Lakehouse-Typescript/pinot-typescript#try-it-locally) | Query Kafka events and local rows with SQL · [Demo](https://github.com/Lakehouse-Typescript/pinot-typescript/blob/main/examples/orders.mjs) | [`pinot-typescript`](https://github.com/Lakehouse-Typescript/pinot-typescript#command-line) |
| [`reyden-typescript`](https://github.com/Lakehouse-Typescript/reyden-typescript#quick-start) | Join Iceberg and Delta data in one report · [Demo](https://github.com/Lakehouse-Typescript/reyden-typescript/blob/main/examples/demo.mjs) | [`reyden`](https://github.com/Lakehouse-Typescript/reyden-typescript#command-line) |
| [`spark-sql`](https://github.com/Lakehouse-Typescript/spark-sql#embedded-sql) | Run Spark SQL locally or on a cluster · [Demo](https://github.com/Lakehouse-Typescript/spark-sql/blob/main/examples/quickstart.mjs) | [Example](https://github.com/Lakehouse-Typescript/spark-sql#check-a-refreshed-table) |
| [`sqlglot-typescript`](https://github.com/Lakehouse-Typescript/sqlglot-typescript#quick-start) | Translate SQL and trace column lineage · [Demo](https://github.com/Lakehouse-Typescript/sqlglot-typescript/blob/main/examples/orders.mjs) | [`sqlglot-typescript`](https://github.com/Lakehouse-Typescript/sqlglot-typescript#command-line) |
| [`substrait`](https://github.com/Lakehouse-Typescript/substrait#quick-start) | Build and validate portable query plans · [Demo](https://github.com/Lakehouse-Typescript/substrait/blob/main/examples/quickstart.mts) | [Example](https://github.com/Lakehouse-Typescript/substrait#execute-one-plan-in-two-engines) |
| [`timeplus-typescript`](https://github.com/Lakehouse-Typescript/timeplus-typescript#quick-start) | Run streaming SQL over incoming data · [Demo](https://github.com/Lakehouse-Typescript/timeplus-typescript/blob/main/examples/quickstart.mts) | [`timeplus`](https://github.com/Lakehouse-Typescript/timeplus-typescript#command-line) |
| [`trino-typescript`](https://github.com/Lakehouse-Typescript/trino-typescript#quick-start) | Run paged queries through a coordinator · [Demo](https://github.com/Lakehouse-Typescript/trino-typescript/blob/main/examples/quickstart.mts) | [`trino-server`](https://github.com/Lakehouse-Typescript/trino-typescript#command-line) |
| [`velox-typescript`](https://github.com/Lakehouse-Typescript/velox-typescript#quick-start) | Filter and aggregate columnar data · [Demo](https://github.com/Lakehouse-Typescript/velox-typescript/blob/main/examples/orders.ts) | [Example](https://github.com/Lakehouse-Typescript/velox-typescript#compare-results-across-engines) |

### DataFrames and sketches

| Package | What to try | Command or example |
| --- | --- | --- |
| [`daft-typescript`](https://github.com/Lakehouse-Typescript/daft-typescript#quick-start) | Search images with a lazy DataFrame · [Demo](https://github.com/Lakehouse-Typescript/daft-typescript/blob/main/examples/search.mjs) | [Example](https://github.com/Lakehouse-Typescript/daft-typescript#reuse-an-export) |
| [`datasketches`](https://github.com/Lakehouse-Typescript/datasketches#quick-start) | Estimate counts and quantiles from streams · [Demo](https://github.com/Lakehouse-Typescript/datasketches/blob/main/examples/quickstart.mjs) | [Example](https://github.com/Lakehouse-Typescript/datasketches#summarize-a-batch-of-predictions) |
| [`pandas-typescript`](https://github.com/Lakehouse-Typescript/pandas-typescript#quick-start) | Join, group and analyze tabular data · [Demo](https://github.com/Lakehouse-Typescript/pandas-typescript/blob/main/examples/sales.mjs) | [Example](https://github.com/Lakehouse-Typescript/pandas-typescript#keep-sql-column-names) |
| [`polars-typescript`](https://github.com/Lakehouse-Typescript/polars-typescript#quick-start) | Build eager and lazy DataFrame queries · [Demo](https://github.com/Lakehouse-Typescript/polars-typescript/blob/main/examples/orders.mjs) | [Example](https://github.com/Lakehouse-Typescript/polars-typescript#compare-two-execution-paths) |
| [`spark-typescript`](https://github.com/Lakehouse-Typescript/spark-typescript#quick-start) | Transform data across partitions · [Demo](https://github.com/Lakehouse-Typescript/spark-typescript/blob/main/examples/quickstart.mts) | [Example](https://github.com/Lakehouse-Typescript/spark-typescript#read-a-table-from-two-engines) |

## Databases and messaging

### Databases and key-value stores

| Package | What to try | Command or example |
| --- | --- | --- |
| [`cassandra-typescript`](https://github.com/Lakehouse-Typescript/cassandra-typescript#quick-start) | Store and query partitioned data with CQL · [Demo](https://github.com/Lakehouse-Typescript/cassandra-typescript/blob/main/examples/quickstart.mjs) | [`cassandra`](https://github.com/Lakehouse-Typescript/cassandra-typescript#command-line) |
| [`etcd-typescript`](https://github.com/Lakehouse-Typescript/etcd-typescript#quick-start) | Run an etcd member and store keys | [`etcd`](https://github.com/Lakehouse-Typescript/etcd-typescript#command-line) |
| [`foundationdb-typescript`](https://github.com/Lakehouse-Typescript/foundationdb-typescript#quick-start) | Apply related key changes in one transaction · [Demo](https://github.com/Lakehouse-Typescript/foundationdb-typescript/blob/main/examples/transfers.mjs) | [`foundationdb-ts`](https://github.com/Lakehouse-Typescript/foundationdb-typescript#command-line) |
| [`kudu-typescript`](https://github.com/Lakehouse-Typescript/kudu-typescript#quick-start) | Update keyed rows and read Kudu snapshots · [Demo](https://github.com/Lakehouse-Typescript/kudu-typescript/blob/main/examples/orders.mjs) | [`kudu-ts`](https://github.com/Lakehouse-Typescript/kudu-typescript#command-line) |
| [`mongodb-database`](https://github.com/Lakehouse-Typescript/mongodb-typescript#quick-start) | Store documents and serve MongoDB clients · [Demo](https://github.com/Lakehouse-Typescript/mongodb-typescript/blob/main/examples/quickstart.mjs) | [`mongodb`](https://github.com/Lakehouse-Typescript/mongodb-typescript#command-line) |
| [`mysql-database-typescript`](https://github.com/Lakehouse-Typescript/mysql-database#quick-start) | Run SQL in a local MySQL database · [Demo](https://github.com/Lakehouse-Typescript/mysql-database/blob/main/examples/quickstart.mjs) | [`mysql-database`](https://github.com/Lakehouse-Typescript/mysql-database#command-line) |
| `neo4j-typescript` (local checkout) | Query a graph with Cypher | `neo4j` |
| [`neon-typescript`](https://github.com/Lakehouse-Typescript/neon-typescript#quick-start) | Preview SQL changes on a database branch · [Demo](https://github.com/Lakehouse-Typescript/neon-typescript/blob/main/examples/orders.mjs) | [`neon-local`](https://github.com/Lakehouse-Typescript/neon-typescript#command-line) |
| [`postgres-database`](https://github.com/Lakehouse-Typescript/postgres-database#quick-start) | Embed PostgreSQL or serve wire clients · [Demo](https://github.com/Lakehouse-Typescript/postgres-database/blob/main/examples/quickstart.mjs) | [`postgres-database`, `initdb`](https://github.com/Lakehouse-Typescript/postgres-database#command-line) |
| [`rocksdb-typescript`](https://github.com/Lakehouse-Typescript/rocksdb-typescript#quick-start) | Scan ordered keys and read snapshots · [Demo](https://github.com/Lakehouse-Typescript/rocksdb-typescript/blob/main/examples/orders.mjs) | [`rocksdb-ts`](https://github.com/Lakehouse-Typescript/rocksdb-typescript#command-line) |
| [`sqlite-typescript`](https://github.com/Lakehouse-Typescript/sqlite-typescript#try-it-locally) | Query SQLite files from Node.js or a browser · [Demo](https://github.com/Lakehouse-Typescript/sqlite-typescript/blob/main/examples/orders.mjs) | [`sqlite-ts`](https://github.com/Lakehouse-Typescript/sqlite-typescript#command-line) |

### Wire protocols and RPC

| Package | What to try | Command or example |
| --- | --- | --- |
| [`dubbo-typescript`](https://github.com/Lakehouse-Typescript/dubbo-typescript#run-locally) | Generate and call Dubbo Triple services · [Demo](https://github.com/Lakehouse-Typescript/dubbo-typescript/blob/main/examples/greeter.mjs) | [`dubbo-typescript`, `protoc-gen-dubbo-ts`](https://github.com/Lakehouse-Typescript/dubbo-typescript#command-line) |
| [`grpc-protocol`](https://github.com/Lakehouse-Typescript/grpc-typescript#try-it-locally) | Generate gRPC services from Protobuf · [Demo](https://github.com/Lakehouse-Typescript/grpc-typescript/blob/main/examples/out/greeter.mjs) | [`grpc-typescript`, `protoc-gen-grpc-ts`](https://github.com/Lakehouse-Typescript/grpc-typescript#command-line) |
| [`mysql-protocol`](https://github.com/Lakehouse-Typescript/mysql-protocol#quick-start) | Query MySQL and stream binary log changes | [Example](https://github.com/Lakehouse-Typescript/mysql-protocol#keep-duplicate-column-names) |
| [`postgres-protocol`](https://github.com/Lakehouse-Typescript/postgres-protocol#quick-start) | Send PostgreSQL queries and stream changes | [Example](https://github.com/Lakehouse-Typescript/postgres-protocol#check-a-parameter-round-trip) |
| [`redis-platform`](https://github.com/Lakehouse-Typescript/redis-platform#quick-start) | Encode RESP values and pipeline Redis requests · [Demo](https://github.com/Lakehouse-Typescript/redis-platform/blob/main/examples/quickstart.mts) | [Example](https://github.com/Lakehouse-Typescript/redis-platform#cache-a-database-row) |

### Full-text and vector search

| Package | What to try | Command or example |
| --- | --- | --- |
| [`elasticsearch-typescript`](https://github.com/Lakehouse-Typescript/elasticsearch-typescript#quick-start) | Index documents and search over HTTP · [Demo](https://github.com/Lakehouse-Typescript/elasticsearch-typescript/blob/main/examples/quickstart.mjs) | [`elasticsearch`](https://github.com/Lakehouse-Typescript/elasticsearch-typescript#command-line) |
| [`faiss-typescript`](https://github.com/Lakehouse-Typescript/faiss-typescript#start-with-exact-search) | Find nearest neighbors in dense vectors · [Demo](https://github.com/Lakehouse-Typescript/faiss-typescript/blob/main/examples/search.mjs) | [Example](https://github.com/Lakehouse-Typescript/faiss-typescript#combine-text-and-vector-matches) |
| [`lakesearch`](https://github.com/Lakehouse-Typescript/lakesearch-typescript#try-it) | Combine full-text and vector rankings · [Demo](https://github.com/Lakehouse-Typescript/lakesearch-typescript/blob/main/examples/demo.mjs) | [`lakesearch`](https://github.com/Lakehouse-Typescript/lakesearch-typescript#query-from-the-command-line) |
| [`lance-typescript`](https://github.com/Lakehouse-Typescript/lance-typescript#quick-start) | Search vectors in a columnar dataset · [Demo](https://github.com/Lakehouse-Typescript/lance-typescript/blob/main/examples/quickstart.mts) | [Example](https://github.com/Lakehouse-Typescript/lance-typescript#verify-a-nearest-neighbor) |
| [`lucene-typescript`](https://github.com/Lakehouse-Typescript/lucene-typescript#run-locally) | Index text and explain ranked results · [Demo](https://github.com/Lakehouse-Typescript/lucene-typescript/blob/main/examples/search.mjs) | [Example](https://github.com/Lakehouse-Typescript/lucene-typescript#add-semantic-matches) |
| [`qdrant-typescript`](https://github.com/Lakehouse-Typescript/qdrant-typescript#quick-start) | Search collections by vector and filter · [Demo](https://github.com/Lakehouse-Typescript/qdrant-typescript/blob/main/examples/hybrid.mjs) | [`qdrant-ts`](https://github.com/Lakehouse-Typescript/qdrant-typescript#command-line) |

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
| [`istio-typescript`](https://github.com/Lakehouse-Typescript/istio-typescript#quick-start) | Analyze mesh routes and configure a proxy · [Demo](https://github.com/Lakehouse-Typescript/istio-typescript/blob/main/examples/demo.mjs) | [`istio`](https://github.com/Lakehouse-Typescript/istio-typescript#command-line) |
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
| [`marquez-typescript`](https://github.com/Lakehouse-Typescript/marquez-typescript#quick-start) | Inspect job and dataset lineage · [Demo](https://github.com/Lakehouse-Typescript/marquez-typescript/blob/main/examples/quickstart.mjs) | [`marquez`](https://github.com/Lakehouse-Typescript/marquez-typescript#command-line) |
| [`openlineage`](https://github.com/Lakehouse-Typescript/openlineage-typescript#quick-start) | Emit metadata about dataset reads and writes · [Demo](https://github.com/Lakehouse-Typescript/openlineage-typescript/blob/main/examples/durable-delivery.mjs) | [Example](https://github.com/Lakehouse-Typescript/openlineage-typescript#look-up-the-recorded-job) |
| [`opentelemetry-typescript`](https://github.com/Lakehouse-Typescript/opentelemetry-typescript#quick-start) | Collect traces, metrics and logs · [Demo](https://github.com/Lakehouse-Typescript/opentelemetry-typescript/blob/main/examples/checkout.mjs) | [`opentelemetry`](https://github.com/Lakehouse-Typescript/opentelemetry-typescript#command-line) |
| [`prometheus-ts`](https://github.com/Lakehouse-Typescript/prometheus-ts#quick-start) | Scrape metrics and query time series | [`prometheus`, `promtool`](https://github.com/Lakehouse-Typescript/prometheus-ts#command-line) |
| [`snowflake-analytics`](https://github.com/Lakehouse-Typescript/snowflake-analytics#quick-start) | Compile warehouse and query reports | [`snowflake-analytics`](https://github.com/Lakehouse-Typescript/snowflake-analytics#command-line) |

### Execution environments

| Package | What to try | Command or example |
| --- | --- | --- |
| [`evm-typescript`](https://github.com/Lakehouse-Typescript/evm-typescript#quick-start) | Inspect and run EVM bytecode | [`evm-ts`](https://github.com/Lakehouse-Typescript/evm-typescript#use-the-cli-in-another-project) |
| [`linux-typescript`](https://github.com/Lakehouse-Typescript/linux-typescript#quick-start) | Run Linux programs in a TypeScript kernel | [`linux`](https://github.com/Lakehouse-Typescript/linux-typescript#command-line) |
| [`openshell-typescript`](https://github.com/Lakehouse-Typescript/openshell-typescript#quick-start) | Run a command in a local sandbox | [`openshell-ts`](https://github.com/Lakehouse-Typescript/openshell-typescript#command-line) |
| [`svm-typescript`](https://github.com/Lakehouse-Typescript/svm-typescript#quick-start) | Simulate transfers and inspect program execution · [Demo](https://github.com/Lakehouse-Typescript/svm-typescript/blob/main/examples/transfer.mjs) | [`svm-ts`](https://github.com/Lakehouse-Typescript/svm-typescript#command-line) |

### Development tools

| Package | What to try | Command or example |
| --- | --- | --- |
| [`claude-typescript`](https://github.com/Lakehouse-Typescript/claude-typescript#quick-start) | Review a repository from the terminal | [`claude-ts`](https://github.com/Lakehouse-Typescript/claude-typescript#command-line) |
| [`git-typescript`](https://github.com/Lakehouse-Typescript/git-typescript#quick-start) | Read Git history and compare changes · [Demo](https://github.com/Lakehouse-Typescript/git-typescript/blob/main/examples/quickstart.mjs) | [`git-ts`](https://github.com/Lakehouse-Typescript/git-typescript#command-line) |
| [`lakehouse-mcp`](https://github.com/Lakehouse-Typescript/lakehouse-mcp#quick-start) | Explore an Iceberg catalog through MCP | [`lakehouse-mcp`](https://github.com/Lakehouse-Typescript/lakehouse-mcp#connect-your-catalog) |
| [`symphony-typescript`](https://github.com/Lakehouse-Typescript/symphony-typescript#quick-start) | Run and inspect a local workflow · [Demo](https://github.com/Lakehouse-Typescript/symphony-typescript/blob/main/examples/demo.mjs) | [`symphony`](https://github.com/Lakehouse-Typescript/symphony-typescript#command-line) |

### Applications and payments

| Package | What to try | Command or example |
| --- | --- | --- |
| [`fineract-typescript`](https://github.com/Lakehouse-Typescript/fineract-typescript#quick-start) | Manage a loan and its repayment schedule · [Demo](https://github.com/Lakehouse-Typescript/fineract-typescript/blob/main/examples/run.mjs) | [`fineract-typescript`](https://github.com/Lakehouse-Typescript/fineract-typescript#command-line) |
| [`moltbook-mastodon`](https://github.com/Lakehouse-Typescript/moltbook-mastodon#quick-start) | Run a local social network | [`moltbook-mastodon`](https://github.com/Lakehouse-Typescript/moltbook-mastodon#command-line) |
| [`x402-typescript`](https://github.com/Lakehouse-Typescript/x402-typescript#quick-start) | Check payment integrations for HTTP endpoints | [`x402`](https://github.com/Lakehouse-Typescript/x402-typescript#command-line) |

## Analytics and machine learning

### Training and inference

| Package | What to try | Command or example |
| --- | --- | --- |
| [`langchain-typescript`](https://github.com/Lakehouse-Typescript/langchain-typescript#quick-start) | Search documents and stream a model reply · [Demo](https://github.com/Lakehouse-Typescript/langchain-typescript/blob/main/examples/search.mjs) | [Example](https://github.com/Lakehouse-Typescript/langchain-typescript#read-a-streamed-reply) |
| [`litellm-typescript`](https://github.com/Lakehouse-Typescript/litellm-typescript#quick-start) | Route model requests through a gateway · [Demo](https://github.com/Lakehouse-Typescript/litellm-typescript/blob/main/examples/router.mjs) | [`litellm-ts`](https://github.com/Lakehouse-Typescript/litellm-typescript#command-line) |
| [`mlflow-typescript`](https://github.com/Lakehouse-Typescript/mlflow-typescript#quick-start) | Track runs and serve registered models | [`mlflow`](https://github.com/Lakehouse-Typescript/mlflow-typescript#command-line) |
| [`ollama-typescript`](https://github.com/Lakehouse-Typescript/ollama-typescript#quick-start) | Run language models on a local server | [`ollama`](https://github.com/Lakehouse-Typescript/ollama-typescript#command-line) |
| [`omnigent-typescript`](https://github.com/Lakehouse-Typescript/omnigent-typescript#try-it-offline) | Save and resume local model sessions · [Demo](https://github.com/Lakehouse-Typescript/omnigent-typescript/blob/main/examples/inventory.mjs) | [`omnigent-typescript`](https://github.com/Lakehouse-Typescript/omnigent-typescript#command-line) |
| [`onnx-typescript`](https://github.com/Lakehouse-Typescript/onnx-typescript#try-the-classifier) | Inspect and execute ONNX graphs · [Demo](https://github.com/Lakehouse-Typescript/onnx-typescript/blob/main/examples/classifier.mjs) | [`onnx-ts`](https://github.com/Lakehouse-Typescript/onnx-typescript#inspect-and-validate-a-file) |
| [`pytorch-typescript`](https://github.com/Lakehouse-Typescript/pytorch-typescript#quick-start) | Train a neural network with typed arrays · [Demo](https://github.com/Lakehouse-Typescript/pytorch-typescript/blob/main/examples/train.mjs) | [Example](https://github.com/Lakehouse-Typescript/pytorch-typescript#pass-a-tensor-to-another-library) |
| [`sklearn-typescript`](https://github.com/Lakehouse-Typescript/sklearn-typescript#quick-start) | Train and reload a classification pipeline · [Demo](https://github.com/Lakehouse-Typescript/sklearn-typescript/blob/main/examples/train.mjs) | [Example](https://github.com/Lakehouse-Typescript/sklearn-typescript#score-a-revised-delivery) |
| [`vllm-typescript`](https://github.com/Lakehouse-Typescript/vllm-typescript#quick-start) | Run and serve local language models | [`vllm`](https://github.com/Lakehouse-Typescript/vllm-typescript#command-line) |
| [`xgboost-typescript`](https://github.com/Lakehouse-Typescript/xgboost-typescript#quick-start) | Train boosted trees and explain predictions · [Demo](https://github.com/Lakehouse-Typescript/xgboost-typescript/blob/main/examples/quickstart.mjs) | [Example](https://github.com/Lakehouse-Typescript/xgboost-typescript#compare-input-formats) |

### Mathematics and finance

| Package | What to try | Command or example |
| --- | --- | --- |
| [`alphaproof-typescript`](https://github.com/Lakehouse-Typescript/alphaproof-typescript#quick-start) | Check a proposed Lean proof · [Demo](https://github.com/Lakehouse-Typescript/alphaproof-typescript/blob/main/examples/prove.mjs) | [`alphaproof-ts`](https://github.com/Lakehouse-Typescript/alphaproof-typescript#command-line) |
| [`alphatensor-typescript`](https://github.com/Lakehouse-Typescript/alphatensor-typescript#quick-start) | Verify matrix multiplication algorithms · [Demo](https://github.com/Lakehouse-Typescript/alphatensor-typescript/blob/main/examples/discover.mjs) | [`alphatensor-ts`](https://github.com/Lakehouse-Typescript/alphatensor-typescript#command-line) |
| [`eureqa-typescript`](https://github.com/Lakehouse-Typescript/eureqa-typescript#quick-start) | Fit equations to measured data · [Demo](https://github.com/Lakehouse-Typescript/eureqa-typescript/blob/main/examples/pendulum.mjs) | [`eureqa-ts`](https://github.com/Lakehouse-Typescript/eureqa-typescript#command-line) |
| [`lean-typescript`](https://github.com/Lakehouse-Typescript/lean-typescript#quick-start) | Check Lean expressions and proofs · [Demo](https://github.com/Lakehouse-Typescript/lean-typescript/tree/main/examples) | [`lean-ts`](https://github.com/Lakehouse-Typescript/lean-typescript#command-line) |
| [`numpy-typescript`](https://github.com/Lakehouse-Typescript/numpy-typescript#quick-start) | Fit a model with multidimensional arrays · [Demo](https://github.com/Lakehouse-Typescript/numpy-typescript/tree/main/examples) | [Example](https://github.com/Lakehouse-Typescript/numpy-typescript#check-a-reversed-view) |
| [`quantlib-typescript`](https://github.com/Lakehouse-Typescript/quantlib-typescript#quick-start) | Price instruments and calculate implied volatility · [Demo](https://github.com/Lakehouse-Typescript/quantlib-typescript/blob/main/examples/portfolio.mjs) | [`quantlib-ts`](https://github.com/Lakehouse-Typescript/quantlib-typescript#command-line) |
| [`scipy-typescript`](https://github.com/Lakehouse-Typescript/scipy-typescript#quick-start) | Solve equations and fit numerical models · [Demo](https://github.com/Lakehouse-Typescript/scipy-typescript/tree/main/examples) | [Example](https://github.com/Lakehouse-Typescript/scipy-typescript#check-a-solution-by-substitution) |
| [`sympy-typescript`](https://github.com/Lakehouse-Typescript/sympy-typescript#quick-start) | Differentiate expressions and solve equations · [Demo](https://github.com/Lakehouse-Typescript/sympy-typescript/blob/main/examples/trajectory.mjs) | [`sympy-ts`](https://github.com/Lakehouse-Typescript/sympy-typescript#command-line) |

### Scientific computing and simulation

| Package | What to try | Command or example |
| --- | --- | --- |
| [`alphafold-typescript`](https://github.com/Lakehouse-Typescript/alphafold-typescript#quick-start) | Read confidence scores from existing predictions · [Demo](https://github.com/Lakehouse-Typescript/alphafold-typescript/blob/main/examples/inspect.mjs) | [`alphafold-ts`](https://github.com/Lakehouse-Typescript/alphafold-typescript#command-line) |
| [`alphaqubit-typescript`](https://github.com/Lakehouse-Typescript/alphaqubit-typescript#quick-start) | Decode surface code measurements · [Demo](https://github.com/Lakehouse-Typescript/alphaqubit-typescript/blob/main/examples/decode.mjs) | [`alphaqubit-ts`](https://github.com/Lakehouse-Typescript/alphaqubit-typescript#command-line) |
| [`mujoco-typescript`](https://github.com/Lakehouse-Typescript/mujoco-typescript#quick-start) | Simulate articulated bodies from XML · [Demo](https://github.com/Lakehouse-Typescript/mujoco-typescript/blob/main/examples/pendulum.mjs) | [`mujoco-ts`](https://github.com/Lakehouse-Typescript/mujoco-typescript#command-line) |
| [`openfoam-typescript`](https://github.com/Lakehouse-Typescript/openfoam-typescript#run-locally) | Simulate flow and heat transport · [Demo](https://github.com/Lakehouse-Typescript/openfoam-typescript/blob/main/examples/demo.mjs) | [`foam-ts`](https://github.com/Lakehouse-Typescript/openfoam-typescript#command-line) |
| [`rapier-typescript`](https://github.com/Lakehouse-Typescript/rapier-typescript#try-it-locally) | Simulate rigid bodies and contacts · [Demo](https://github.com/Lakehouse-Typescript/rapier-typescript/blob/main/examples/crates.mjs) | [Example](https://github.com/Lakehouse-Typescript/rapier-typescript#compare-two-collisions) |
| [`rdkit-typescript`](https://github.com/Lakehouse-Typescript/rdkit-typescript#quick-start) | Inspect molecules and search a collection · [Demo](https://github.com/Lakehouse-Typescript/rdkit-typescript/blob/main/examples/explore.mjs) | [`rdkit-ts`](https://github.com/Lakehouse-Typescript/rdkit-typescript#command-line) |

### Geospatial analysis

| Package | What to try | Command or example |
| --- | --- | --- |
| [`geos-typescript`](https://github.com/Lakehouse-Typescript/geos-typescript#quick-start) | Intersect parcels and index geometries · [Demo](https://github.com/Lakehouse-Typescript/geos-typescript/blob/main/examples/parcels.mjs) | [Example](https://github.com/Lakehouse-Typescript/geos-typescript#check-the-measurement-units) |
| [`gis-typescript`](https://github.com/Lakehouse-Typescript/gis-typescript#quick-start) | Measure distances and join spatial data · [Demo](https://github.com/Lakehouse-Typescript/gis-typescript/blob/main/examples/berlin.mjs) | [`gis-ts`](https://github.com/Lakehouse-Typescript/gis-typescript#command-line) |

## Graphics and media

### Browser, layout and typography

| Package | What to try | Command or example |
| --- | --- | --- |
| [`browser-typescript`](https://github.com/Lakehouse-Typescript/browser-typescript#quick-start) | Inspect layout and capture web pages · [Demo](https://github.com/Lakehouse-Typescript/browser-typescript/blob/main/examples/demo.mjs) | [`browser-ts`](https://github.com/Lakehouse-Typescript/browser-typescript#command-line) |
| [`canvas-typescript`](https://github.com/Lakehouse-Typescript/canvas-typescript#quick-start) | Draw charts with the Canvas 2D API · [Demo](https://github.com/Lakehouse-Typescript/canvas-typescript/blob/main/examples/chart.mjs) | [Example](https://github.com/Lakehouse-Typescript/canvas-typescript#check-label-placement) |
| [`compositor-typescript`](https://github.com/Lakehouse-Typescript/compositor-typescript#quick-start) | Compose 2D layers and pick objects · [Demo](https://github.com/Lakehouse-Typescript/compositor-typescript/blob/main/examples/atlas.mjs) | [Example](https://github.com/Lakehouse-Typescript/compositor-typescript#check-the-hit-area) |
| [`css-fragmentation-typescript`](https://github.com/Lakehouse-Typescript/css-fragmentation-typescript#quick-start) | Split measured text across pages and columns · [Demo](https://github.com/Lakehouse-Typescript/css-fragmentation-typescript/blob/main/examples/journal.mjs) | [Example](https://github.com/Lakehouse-Typescript/css-fragmentation-typescript#test-a-page-break) |
| [`filter-effects-typescript`](https://github.com/Lakehouse-Typescript/filter-effects-typescript#quick-start) | Apply CSS filters to RGBA pixels · [Demo](https://github.com/Lakehouse-Typescript/filter-effects-typescript/blob/main/examples/filters.mjs) | [Example](https://github.com/Lakehouse-Typescript/filter-effects-typescript#check-the-order-of-filters) |
| [`font-loading-typescript`](https://github.com/Lakehouse-Typescript/font-loading-typescript#quick-start) | Load and select font faces from CSS · [Demo](https://github.com/Lakehouse-Typescript/font-loading-typescript/blob/main/examples/specimen.mjs) | [Example](https://github.com/Lakehouse-Typescript/font-loading-typescript#measure-the-selected-face) |
| [`text-layout-typescript`](https://github.com/Lakehouse-Typescript/text-layout-typescript#quick-start) | Shape and wrap multilingual text | [Example](https://github.com/Lakehouse-Typescript/text-layout-typescript#check-a-label-at-two-widths) |
| [`web-animations-typescript`](https://github.com/Lakehouse-Typescript/web-animations-typescript#quick-start) | Sample CSS animations at a chosen time · [Demo](https://github.com/Lakehouse-Typescript/web-animations-typescript/blob/main/examples/timeline.mjs) | [Example](https://github.com/Lakehouse-Typescript/web-animations-typescript#check-the-direction-of-travel) |

### Images, video and 3D

| Package | What to try | Command or example |
| --- | --- | --- |
| [`blender-typescript`](https://github.com/Lakehouse-Typescript/blender-typescript#quick-start) | Convert scenes and render frames · [Demo](https://github.com/Lakehouse-Typescript/blender-typescript/blob/main/examples/studio.mjs) | [`blender-ts`](https://github.com/Lakehouse-Typescript/blender-typescript#command-line) |
| [`cad-typescript`](https://github.com/Lakehouse-Typescript/cad-typescript#quick-start) | Measure and export parametric solids · [Demo](https://github.com/Lakehouse-Typescript/cad-typescript/blob/main/examples/demo.mjs) | [`cad-ts`](https://github.com/Lakehouse-Typescript/cad-typescript#command-line) |
| [`ffmpeg-typescript`](https://github.com/Lakehouse-Typescript/ffmpeg-typescript#quick-start) | Convert media and inspect stream metadata · [Demo](https://github.com/Lakehouse-Typescript/ffmpeg-typescript/blob/main/examples/convert.mjs) | [`ffmpeg-ts`, `ffprobe-ts`](https://github.com/Lakehouse-Typescript/ffmpeg-typescript#command-line) |
| [`imagemagick-typescript`](https://github.com/Lakehouse-Typescript/imagemagick-typescript#quick-start) | Transform images and inspect dimensions · [Demo](https://github.com/Lakehouse-Typescript/imagemagick-typescript/blob/main/examples/contact-sheet.mjs) | [`magick-ts`](https://github.com/Lakehouse-Typescript/imagemagick-typescript#command-line) |
| [`opencv-typescript`](https://github.com/Lakehouse-Typescript/opencv-typescript#quick-start) | Inspect images and extract edges · [Demo](https://github.com/Lakehouse-Typescript/opencv-typescript/blob/main/examples/detect.mjs) | [`opencv-ts`](https://github.com/Lakehouse-Typescript/opencv-typescript#command-line) |
| [`pdf-typescript`](https://github.com/Lakehouse-Typescript/pdf-typescript#quick-start) | Create PDFs from drawing commands · [Demo](https://github.com/Lakehouse-Typescript/pdf-typescript/blob/main/examples/guide.mjs) | [`pdf-ts`](https://github.com/Lakehouse-Typescript/pdf-typescript#json-cli) |
| [`skia-typescript`](https://github.com/Lakehouse-Typescript/skia-typescript#quick-start) | Render SVG and draw raster images · [Demo](https://github.com/Lakehouse-Typescript/skia-typescript/blob/main/examples/poster.mjs) | [`skia-ts`](https://github.com/Lakehouse-Typescript/skia-typescript#command-line) |
| [`svg-typescript`](https://github.com/Lakehouse-Typescript/svg-typescript#quick-start) | Render SVG to PNG or vector PDF · [Demo](https://github.com/Lakehouse-Typescript/svg-typescript/blob/main/examples/atlas.mjs) | [`svg-ts`](https://github.com/Lakehouse-Typescript/svg-typescript#command-line) |
| [`unreal-engine-typescript`](https://github.com/Lakehouse-Typescript/unreal-engine-typescript#race-at-monaco-and-monza) | Build and inspect an interactive 3D level · [Demo](https://github.com/Lakehouse-Typescript/unreal-engine-typescript/blob/main/examples/village.mjs) | [`unreal-ts`](https://github.com/Lakehouse-Typescript/unreal-engine-typescript#command-line) |

## Shared workflow

[`lakehouse-kafka`](https://github.com/Lakehouse-Typescript/lakehouse-kafka)
connects the streaming and table-format packages. Its [local workflow guide](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/docs/local-workflow.md)
walks through Kafka, an Iceberg REST catalog, and Iceberg and Delta sinks.
