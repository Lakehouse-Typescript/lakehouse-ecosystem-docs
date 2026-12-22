# Package map

Packages are organized by the work they handle. Follow the links to the package
reference for API details and standalone examples.

## Streaming and orchestration

| Package | Role |
| --- | --- |
| [`kafka-platform`](https://github.com/iceberg-capybara/kafka-platform) | Kafka broker, protocol, and TypeScript clients. |
| [`lakehouse-kafka`](https://github.com/Lakehouse-Typescript/lakehouse-kafka) | Kafka consumers, durable checkpoints, and Iceberg/Delta sink adapters. |
| [`flink-typescript`](https://github.com/Lakehouse-Typescript/flink-typescript) | Stateful stream processing, windows, checkpoints, and recovery. |
| [`prometheus-ts`](https://github.com/Lakehouse-Typescript/prometheus-ts) | Prometheus-compatible scraping, querying, and local TSDB operations. |

## Table formats and data files

| Package | Role |
| --- | --- |
| [`iceberg-typescript`](https://github.com/Lakehouse-Typescript/iceberg-typescript) | Iceberg table metadata, scans, writes, snapshots, and file IO. |
| [`iceberg-catalog`](https://github.com/Lakehouse-Typescript/iceberg-catalog) | Iceberg REST catalog server and catalog workflows. |
| [`delta-typescript`](https://github.com/Lakehouse-Typescript/delta-lake) | Delta Lake tables, transactions, schema handling, and storage adapters. |
| [`parquet-typescript`](https://github.com/Lakehouse-Typescript/parquet-typescript) | Parquet row, column, and metadata access. |
| [`avro-type`](https://github.com/Lakehouse-Typescript/avro-typescript) | Avro schema, record, and container-file operations. |
| [`buffers-protocol`](https://github.com/Lakehouse-Typescript/buffers-protocol) | Protocol buffers with TypeScript schema and message helpers. |

## Query and interchange

| Package | Role |
| --- | --- |
| [`iceberg-sql`](https://github.com/Lakehouse-Typescript/iceberg-sql) | SQL sessions over Iceberg tables and metadata. |
| [`lakehouse-mcp`](https://github.com/Lakehouse-Typescript/lakehouse-mcp) | Read-only catalog discovery and SQL through MCP. |
| [`spark-sql`](https://github.com/Lakehouse-Typescript/spark-sql) | Spark SQL workflows and Iceberg snapshot reads. |
| [`substrait`](https://github.com/Lakehouse-Typescript/substrait) | Substrait expression and relation plan construction. |
| [`arrow-flight`](https://github.com/Lakehouse-Typescript/arrow-flight) | Arrow Flight client/server RPC and Flight SQL support. |
| [`datasketches`](https://github.com/Lakehouse-Typescript/datasketches) | Mergeable approximate sketches and quantile summaries. |

## Shared workflow

[`lakehouse-kafka`](https://github.com/Lakehouse-Typescript/lakehouse-kafka)
connects the streaming and table-format packages. Its [local workflow guide](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/docs/local-workflow.md)
walks through Kafka, an Iceberg REST catalog, and Iceberg and Delta sinks.
