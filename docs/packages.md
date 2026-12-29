---
title: "TypeScript libraries for streaming, tables, and SQL"
description: "Choose TypeScript packages for Kafka streams, Apache Iceberg and Delta Lake tables, SQL queries, data formats, and database connections."
---

# Package map

Packages are organized by the work they handle. Follow the links to the package
reference for API details and standalone examples.

For a first run, choose a package and follow its README setup. For a second
step, try [a shared Iceberg table in Go, TypeScript and C#](/guides/iceberg-local),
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

| Package | Role |
| --- | --- |
| [`kafka-platform`](https://github.com/Lakehouse-Typescript/kafka-platform) | Kafka broker, protocol, and TypeScript clients. |
| [`lakehouse-kafka`](https://github.com/Lakehouse-Typescript/lakehouse-kafka) | Kafka consumers, durable checkpoints, and Iceberg/Delta sink adapters. |
| [`flink-typescript`](https://github.com/Lakehouse-Typescript/flink-typescript) | Stateful stream processing, windows, checkpoints, and recovery. |
| [`prometheus-ts`](https://github.com/Lakehouse-Typescript/prometheus-ts) | Prometheus-compatible scraping, querying, and local TSDB operations. |
| [`airbyte-typescript`](https://github.com/Lakehouse-Typescript/airbyte-typescript) | Build connectors and sync records between sources and destinations. |
| [`airflow-typescript`](https://github.com/Lakehouse-Typescript/airflow-typescript) | Define and schedule DAGs, then [add a provider](https://github.com/Lakehouse-Typescript/airflow-typescript#add-a-provider) for external services. |
| [`debezium`](https://github.com/Lakehouse-Typescript/debezium) | Capture database changes and emit change events. |
| [`schema-registry-kafka`](https://github.com/Lakehouse-Typescript/schema-registry-kafka) | Register schemas and serialize Kafka records. |
| [`marquez-typescript`](https://github.com/Lakehouse-Typescript/marquez-typescript) | Store OpenLineage events and explore job and dataset dependencies. |
| [`openlineage`](https://github.com/Lakehouse-Typescript/openlineage-typescript) | Report datasets, jobs and runs through OpenLineage. |
| [`temporal-typescript`](https://github.com/Lakehouse-Typescript/temporal-typescript) | Run durable workflows and activities. |
| [`risingwave`](https://github.com/Lakehouse-Typescript/risingwave) | Maintain streaming SQL views as events arrive. |

## Table formats and data files

| Package | Role |
| --- | --- |
| [`iceberg-typescript`](https://github.com/Lakehouse-Typescript/iceberg-typescript) | Iceberg table metadata, scans, writes, snapshots, and file IO. |
| [`iceberg-catalog`](https://github.com/Lakehouse-Typescript/iceberg-catalog) | Iceberg REST catalog server and catalog workflows. |
| [`delta-typescript`](https://github.com/Lakehouse-Typescript/delta-lake) | Delta Lake tables, transactions, schema handling, and storage adapters. |
| [`parquet-typescript`](https://github.com/Lakehouse-Typescript/parquet-typescript) | Parquet row, column, and metadata access. |
| [`avro-type`](https://github.com/Lakehouse-Typescript/avro-typescript) | Avro schema, record, and container-file operations. |
| [`buffers-protocol`](https://github.com/Lakehouse-Typescript/buffers-protocol) | Protocol buffers with TypeScript schema and message helpers. |
| [`lance-typescript`](https://github.com/Lakehouse-Typescript/lance-typescript) | Read and write Lance datasets. |
| [`xtable-typescript`](https://github.com/Lakehouse-Typescript/xtable-typescript) | Synchronize table metadata across lakehouse formats. |
| [`tableflow`](https://github.com/Lakehouse-Typescript/tableflow) | Turn Kafka events into lakehouse tables. |
| [`hive-metastore`](https://github.com/Lakehouse-Typescript/hive-metastore) | Manage Hive metadata through a client or embedded service. |
| [`hadoop-typescript`](https://github.com/Lakehouse-Typescript/hadoop-typescript) | Work with Hadoop storage and distributed processing. |
| [`s3-typescript`](https://github.com/Lakehouse-Typescript/s3-typescript) | Host an S3-compatible object store. |

## Query and interchange

| Package | Role |
| --- | --- |
| [`iceberg-sql`](https://github.com/Lakehouse-Typescript/iceberg-sql) | SQL sessions over Iceberg tables and metadata. |
| [`lakehouse-mcp`](https://github.com/Lakehouse-Typescript/lakehouse-mcp) | Read-only catalog discovery and SQL through MCP. |
| [`spark-sql`](https://github.com/Lakehouse-Typescript/spark-sql) | Spark SQL workflows and Iceberg snapshot reads. |
| [`substrait`](https://github.com/Lakehouse-Typescript/substrait) | Substrait expression and relation plan construction. |
| [`arrow-flight`](https://github.com/Lakehouse-Typescript/arrow-flight) | Arrow Flight client/server RPC and Flight SQL support. |
| [`datasketches`](https://github.com/Lakehouse-Typescript/datasketches) | Mergeable approximate sketches and quantile summaries. |
| [`spark-typescript`](https://github.com/Lakehouse-Typescript/spark-typescript) | Process partitioned data with Spark-style transformations. |
| [`trino-typescript`](https://github.com/Lakehouse-Typescript/trino-typescript) | Run distributed queries through a coordinator and workers. |
| [`clickhouse-typescript`](https://github.com/Lakehouse-Typescript/clickhouse-typescript) | Serve analytical SQL over ClickHouse-compatible interfaces. |
| [`dbt-typescript`](https://github.com/Lakehouse-Typescript/dbt-typescript) | Run SQL transformations and manage dbt projects. |
| [`iceberg-go-sql`](https://github.com/Lakehouse-Typescript/iceberg-go-sql) | Use embedded Iceberg SQL from Go. |
| [`iceberg-csharp`](https://github.com/Lakehouse-Typescript/iceberg-csharp) | Read and write Iceberg tables from .NET. |

## Databases and messaging

| Package | Role |
| --- | --- |
| [`postgres-database`](https://github.com/Lakehouse-Typescript/postgres-database) | Embed PostgreSQL or start a server for PostgreSQL drivers. |
| [`postgres-protocol`](https://github.com/Lakehouse-Typescript/postgres-protocol) | Connect to PostgreSQL and handle replication messages. |
| [`mysql-protocol`](https://github.com/Lakehouse-Typescript/mysql-protocol) | Query MySQL through its wire protocol. |
| [`redis-platform`](https://github.com/Lakehouse-Typescript/redis-platform) | Use Redis clients, codecs and server callbacks. |
| [`rabbitmq-typescript`](https://github.com/Lakehouse-Typescript/rabbitmq-typescript) | Exchange messages through an AMQP broker. |
| [`elasticsearch-typescript`](https://github.com/Lakehouse-Typescript/elasticsearch-typescript) | Index and search documents. |
| [`neo4j-database`](https://github.com/Lakehouse-Typescript/neo4j-typescript) | Store graphs and run Cypher queries. |
| [`etcd-typescript`](https://github.com/Lakehouse-Typescript/etcd-typescript) | Run an etcd member or use the gRPC client. |

## Infrastructure and services

| Package | Role |
| --- | --- |
| [`git-typescript`](https://github.com/Lakehouse-Typescript/git-typescript) | Read, write, and serve Git repositories. |
| [`argocd-typescript`](https://github.com/Lakehouse-Typescript/argocd) | Deploy Kubernetes applications from Git. |
| [`docker-typescript`](https://github.com/Lakehouse-Typescript/docker-typescript) | Run Linux containers through the Docker Engine API. |
| [`kubernetes-typescript`](https://github.com/Lakehouse-Typescript/kubernetes-typescript) | Manage Kubernetes resources through an API or CLI. |
| [`minikube`](https://github.com/Lakehouse-Typescript/minikube) | Run local Kubernetes clusters in containers. |
| [`helm-typescript`](https://github.com/Lakehouse-Typescript/helm-typescript) | Render and manage Helm charts. |
| [`terraform-typescript`](https://github.com/Lakehouse-Typescript/terraform-typescript) | Work with Terraform configurations and infrastructure. |
| [`envoy-typescript`](https://github.com/Lakehouse-Typescript/envoy-typescript) | Route network traffic through an Envoy-compatible proxy. |
| [`httpd-typescript`](https://github.com/Lakehouse-Typescript/httpd-typescript) | Serve HTTP requests and static files. |
| [`vault-typescript`](https://github.com/Lakehouse-Typescript/vault-typescript) | Manage secrets and credentials with a Vault-compatible API. |
| [`x402-typescript`](https://github.com/Lakehouse-Typescript/x402-typescript) | Add payment requests and settlement to HTTP services. |

## Analytics and machine learning

| Package | Role |
| --- | --- |
| [`grafana-typescript`](https://github.com/Lakehouse-Typescript/grafana-typescript) | Manage dashboards and observability resources. |
| [`snowflake-analytics`](https://github.com/Lakehouse-Typescript/snowflake-analytics) | Explore warehouse usage and query performance. |
| [`xgboost-typescript`](https://github.com/Lakehouse-Typescript/xgboost-typescript) | Train boosted trees and use XGBoost model files in Node.js and browsers. |
| [`mlflow-typescript`](https://github.com/Lakehouse-Typescript/mlflow-typescript) | Track experiments and serve models. |
| [`ray-typescript`](https://github.com/Lakehouse-Typescript/ray-typescript) | Run distributed tasks and actors. |

## Shared workflow

[`lakehouse-kafka`](https://github.com/Lakehouse-Typescript/lakehouse-kafka)
connects the streaming and table-format packages. Its [local workflow guide](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/docs/local-workflow.md)
walks through Kafka, an Iceberg REST catalog, and Iceberg and Delta sinks.
