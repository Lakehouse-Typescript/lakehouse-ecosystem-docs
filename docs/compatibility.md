# Compatibility matrix

This matrix records independent-client and fresh-consumer workflows configured
in the package CI files. The workflow column is the source for the latest
tested version, trigger, and scenario details.

Last checked against the local worktrees on 2026-12-12.

| Workflow | Package path | Independent implementation and scope | CI trigger |
| --- | --- | --- | --- |
| [PyArrow Flight](https://github.com/Lakehouse-Typescript/arrow-flight/blob/main/.github/workflows/ci.yml) | `arrow-flight` | Python 3.12 with `pyarrow` installed at job time; reads the Flight schema and record batches from the TypeScript server. | Pull requests and pushes to `main` |
| [PyIceberg REST](https://github.com/Lakehouse-Typescript/iceberg-catalog/blob/main/.github/workflows/ci.yml) | `iceberg-catalog` | Python 3.12 with `pyiceberg[pyarrow]`; Python creates and reads a table, then TypeScript reads the same table. | Pull requests and pushes to `main` |
| [DuckDB Iceberg](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/.github/workflows/ci.yml) | `iceberg-typescript` | DuckDB CLI 2.0.1; scenarios cover TypeScript-written tables, DuckDB-written Parquet, snapshots, evolution, and delete files. | Pull requests, pushes, tags, and manual runs |
| [Delta parity](https://github.com/Lakehouse-Typescript/delta-lake/blob/main/.github/workflows/runtime-tests.yml) | `delta-typescript` | `deltalake` 1.7.0, Delta Spark 4.4.1, PySpark 4.2.0, and PyArrow 26.0.1; compares TypeScript, Spark, and delta-rs results. | Pull requests, pushes, tags, and manual runs |
| [librdkafka idempotence](https://github.com/iceberg-capybara/kafka-platform/blob/main/.github/workflows/ci.yml) | `kafka-platform` | Python 3.12 with `confluent-kafka`; sends 25,000 records with idempotence enabled and prints client/library versions and delivery errors. | Pull requests and pushes |
| [Published lakehouse consumer](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/.github/workflows/ci.yml) | `lakehouse-kafka` | Packs the package, installs it into a fresh npm directory, and runs against Kafka 4.4.0 with Delta 0.1.0 and 0.3.0. | Pull requests, pushes, and manual runs |
| [Published catalog stack](https://github.com/Lakehouse-Typescript/iceberg-catalog/blob/main/.github/workflows/ci.yml) | `iceberg-catalog` | Packs the catalog package, installs it into a fresh npm directory, and runs a consumer workflow. | Pull requests and pushes to `main` |

PyArrow, PyIceberg, and confluent-kafka are installed from the current package
index in their workflows. The DuckDB CLI and the Delta parity Python packages
are version-pinned. The published-consumer jobs pin their npm dependency
versions in the consumer fixtures.

## Cross-package consumer inputs

| Consumer | Independent package install | Source |
| --- | --- | --- |
| Kafka to Iceberg and Delta | `lakehouse-kafka` tarball plus pinned Kafka, Iceberg, SQL, Delta, and KafkaJS packages in a temporary npm project. | [`test-published-consumer.mjs`](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/scripts/test-published-consumer.mjs) |
| Iceberg catalog application | `iceberg-catalog` tarball installed in a clean temporary npm project. | [`test-published-stack.mjs`](https://github.com/Lakehouse-Typescript/iceberg-catalog/blob/main/scripts/test-published-stack.mjs) |

## Updating this page

When a workflow changes, update its row with the external package version,
scenario, and trigger shown by the workflow. Keep the matrix focused on
configured checks; CI results remain the evidence for each run.
