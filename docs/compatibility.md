---
title: "Lakehouse package compatibility and verification"
description: "Check TypeScript package versions, supported storage configurations, and interoperability results for PyArrow, DuckDB, PyIceberg, and Kafka."
---

# Compatibility matrix

On this page

- [Cross-package consumer inputs](#cross-package-consumer-inputs)
- [Local interoperability checks](#local-interoperability-checks)
- [Compare SQL text values](#compare-sql-text-values)
- [Configured cloud checks](#configured-cloud-checks)
- [Updating this page](#updating-this-page)

This matrix records independent-client and fresh-consumer workflows configured
in the package CI files. The workflow column is the source for the latest
tested version, trigger, and scenario details.

Last checked against the local worktrees on 2026-12-19.

| Workflow | Package path | Independent implementation and scope | CI trigger |
| --- | --- | --- | --- |
| [PyArrow Flight](https://github.com/Lakehouse-Typescript/arrow-flight/blob/main/.github/workflows/ci.yml) | `arrow-flight` | Python 3.12 with `pyarrow` installed at job time; reads the Flight schema and record batches from the TypeScript server. | Pull requests and pushes to `main` |
| [PyIceberg REST](https://github.com/Lakehouse-Typescript/iceberg-catalog/blob/main/.github/workflows/ci.yml) | `iceberg-catalog` | Python 3.12 with `pyiceberg[pyarrow]`; Python creates and reads a table, then TypeScript reads the same table. | Pull requests and pushes to `main` |
| [DuckDB Iceberg](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/.github/workflows/ci.yml) | `iceberg-typescript` | DuckDB CLI 2.0.1; scenarios cover TypeScript-written tables, DuckDB-written Parquet, snapshots, evolution, and delete files. | Pull requests, pushes, tags, and manual runs |
| [Polaris](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/.github/workflows/ci.yml) | `iceberg-typescript` | Polaris and Silo cover vended credentials, app-managed credentials, OAuth2 renewal, and pagination. | Pull requests, pushes to `main`, and manual runs |
| [Delta parity](https://github.com/Lakehouse-Typescript/delta-lake/blob/main/.github/workflows/runtime-tests.yml) | `delta-typescript` | `deltalake` 1.7.0, Delta Spark 4.4.1, PySpark 4.2.0, and PyArrow 26.0.1; compares TypeScript, Spark, and delta-rs results. | Pull requests, pushes, tags, and manual runs |
| [librdkafka idempotence](https://github.com/Lakehouse-Typescript/kafka-platform/blob/main/.github/workflows/ci.yml) | `kafka-platform` | Python 3.12 with `confluent-kafka`; sends 25,000 records with idempotence enabled and prints client/library versions and delivery errors. | Pull requests and pushes |
| [Published lakehouse consumer](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/.github/workflows/ci.yml) | `lakehouse-kafka` | Packs the package, installs it into a fresh npm directory, and runs against Kafka 4.4.0 with Delta 0.1.0 and 0.3.0. | Pull requests, pushes, and manual runs |
| [Published catalog stack](https://github.com/Lakehouse-Typescript/iceberg-catalog/blob/main/.github/workflows/ci.yml) | `iceberg-catalog` | Packs the catalog package, installs it into a fresh npm directory, and runs a consumer workflow. | Pull requests and pushes to `main` |
| [PostgreSQL CDC recovery](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/.github/workflows/postgres-cdc.yml) | `lakehouse-ecosystem-docs` | Builds sibling packages and checks PostgreSQL, Kafka, Iceberg, and MCP across a forced restart. | Pull requests, pushes, and manual runs |
| [README installs](https://github.com/Lakehouse-Typescript/iceberg-sql/blob/main/.github/workflows/ci.yml) | Iceberg, SQL, catalog, Kafka, MCP, and Tableflow | Installs documented npm examples in fresh projects with packed candidates and sibling versions. Catalog and MCP also check published siblings on releases and manual runs. | Pull requests, pushes, and releases |
| [Public Amazon S3](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/.github/workflows/ci.yml) | `iceberg-typescript` | Reads and range-reads a public NOAA object through S3 FileIO. | Pull requests, pushes, and manual runs |
| [Tableflow streaming compatibility](https://github.com/Lakehouse-Typescript/tableflow/blob/main/.github/workflows/ci.yml) | `tableflow` | Exercises crash recovery, rebalances, and schema changes with minimum and latest Iceberg and Kafka Platform versions. | Pull requests, pushes to `main`, and manual runs |
| [Published release train](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/.github/workflows/release-train.yml) | Iceberg, SQL, catalog, Kafka, MCP, and Tableflow | Installs each published README example and checks the resolved sibling versions, including nested dependencies. | Manual runs |

PyArrow, PyIceberg, and confluent-kafka are installed from the current package
index in their workflows. The DuckDB CLI and the Delta parity Python packages
are version-pinned. The published-consumer integration jobs pin their npm
dependency versions in the consumer fixtures. The README install checks also
exercise current npm tags.

## Cross-package consumer inputs

The lakehouse packages declare minimum peer versions and accept newer
releases. Pin versions in application lockfiles for reproducible deployments.
The workflows below record the version combinations exercised in practice.

| Consumer | Independent package install | Source |
| --- | --- | --- |
| Kafka to Iceberg and Delta | `lakehouse-kafka` tarball plus pinned Kafka, Iceberg, SQL, Delta, and KafkaJS packages in a temporary npm project. | [`test-published-consumer.mjs`](https://github.com/Lakehouse-Typescript/lakehouse-kafka/blob/main/scripts/test-published-consumer.mjs) |
| Iceberg catalog application | `iceberg-catalog` tarball installed in a clean temporary npm project. | [`test-published-stack.mjs`](https://github.com/Lakehouse-Typescript/iceberg-catalog/blob/main/scripts/test-published-stack.mjs) |

README checks cover npm's documented resolution and explicitly selected sibling
versions. Catalog and MCP use packed sibling candidates in pull requests and
check the published registry on releases and manual runs. Set
`README_ICEBERG_SQL_PACK` and `README_ICEBERG_TYPESCRIPT_PACK` to absolute
tarball paths to run the candidate checks locally. Published catalog and SQL
peer ranges select Iceberg 0.8 for the catalog stack. The local candidates
accept Iceberg 0.9 through their minimum-version peer ranges.

Run `npm run check:release-train` to verify the current npm releases in clean
consumer directories. The check reads the README and manifest from each
published archive, installs the documented commands, and tests the latest
siblings together. It also checks nested dependency resolution. The
[release-train workflow](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/.github/workflows/release-train.yml) runs on demand.
Run it after publishing the coordinated package versions. The local
per-package checks also support release candidates before publication.

To verify coordinated candidates, pack the six sibling checkouts in isolated
copies and run the same checks against their archives. The output directory
must be empty.

```sh
node scripts/pack-release-candidates.mjs /path/to/siblings /path/to/empty-output
npm run check:release-train -- --candidate-dir /path/to/empty-output
```

The check reads the candidates' own READMEs and verifies archive integrity in
each installed dependency tree. Other siblings use their current npm releases.
The release-train workflow also offers candidate and combined runs with a
branch, tag, or commit for each checkout.

### Published package results

The following clean npm installs were checked on 2026-12-19 with strict peer
resolution. Each row names the exact versions used.

| Combination | Status | Result |
| --- | --- | --- |
| `iceberg-sql@0.7.0` and `iceberg-typescript@0.9.0` | Failing | npm reports a peer conflict. The SQL release accepts Iceberg 0.8. |
| `iceberg-catalog@0.6.1`, `iceberg-sql@0.7.0`, and `iceberg-typescript@0.9.0` | Failing | The published catalog and SQL peer ranges select Iceberg 0.8. |
| `lakehouse-kafka@0.3.0`, `kafka-platform@0.4.0`, and `iceberg-typescript@0.9.0` | Failing | The Kafka package's published peer range selects Iceberg 0.8. |
| `lakehouse-mcp@0.2.0`, `iceberg-sql@0.7.0`, and `iceberg-typescript@0.9.0` | Failing | The SQL peer range determines the conflict. |
| `tableflow@0.2.1`, `kafka-platform@0.4.0`, and `iceberg-typescript@0.9.0` | Older nested versions | npm installs Tableflow's pinned Iceberg 0.7 and Kafka Platform 0.1 alongside the top-level versions. |

The local dependency changes accept the newer versions. The published
release-train check confirms the coordinated releases once they are available.

### Support and verification scope

| Workflow | Choose | Verification and setup |
| --- | --- | --- |
| Namespaces, views, and multi-table transactions | SQL or REST catalog | Choose a catalog that implements the operation using the [catalog support matrix](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/docs/feature-status.md#catalog-support). The directory catalog handles file-based table operations. |
| GCS and Azure from browsers and Workers | Remote storage binding or REST configuration | Use the native GCS and Azure entry points in Node.js. |
| AWS Glue and signed S3, hosted Workers and R2 | Sandbox workflows below | Local fixtures cover the recorded results. Live verification is pending. |
| S3 Tables, BigLake, Databricks, and OneLake cloud catalogs | Opt-in [cloud catalog checks](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/interop/cloud-catalogs.test.mjs) | Use disposable service configurations. Live verification is pending. |

For strict TypeScript checks of the published `iceberg-typescript/server` 0.9.0
declarations, install `@azure/identity`, `google-auth-library`, and
`@cedar-policy/cedar-wasm`. The published catalog 0.6.1 declarations also use
`@types/pg`. The local catalog source declares its pool settings using
its own types.

## Local interoperability checks

The following checks ran against the local worktrees on 2026-12-19.

| Implementation | Scope | Result |
| --- | --- | --- |
| PyLance 15 | Lance 2.1 and 2.2, with Arrow data in both directions | 121 TypeScript-written and 117 Python-written datasets passed |
| Iceberg Java on JDK 21 | Local table reads, required columns, partition transforms, and UUID sort order | 4 selected checks passed |
| Apache Kafka 3.9.1 | Two partitions and a process kill between Iceberg commit and Kafka checkpoint | 8 unique records recovered |
| Apache Kafka 3.9.1, three brokers | Three partitions, consumer rebalances, leader loss and restart, and committed and aborted transactions with KafkaJS and Kafka Platform | Replicas rejoined and each committed record appeared once |
| Tableflow with Apache Kafka 3.9.1 | Iceberg 0.7.0 and Kafka Platform 0.1.0 across process crashes, rebalances, and schema changes | Minimum-version recovery passed |
| Apache Polaris 1.9 and Silo | Vended and app-managed S3-compatible credentials, OAuth2 renewal, and pagination | 3 checks passed |
| Glue, BigLake, and OneLake fixtures | Cloud quickstarts, credential negotiation, and Glue signing using local HTTP and fetch fixtures | 10 checks passed |
| PostgreSQL 16 and Kafka | Snapshot, insert, update, delete, tombstone, forced restart, Iceberg snapshots, and MCP query | 6 events and 2 matching current rows in two runs |
| SQL and MCP | Bounded joins and `UNNEST` over MCP, including candidate pairs that produce an empty result | 28 MCP checks passed with the source-built SQL package on Node.js 22.15 and 24 |
| Packed MCP core install | REST handshake and namespace query with cloud SDKs omitted | 9 packages installed, down from 96 in the baseline |
| Cloudflare workerd and Chromium | Authenticated Worker and browser quickstarts using Miniflare storage, plus Wrangler deployment dry run | Local runtime and bundle checks passed |
| Amazon S3 public object | S3 FileIO reads, range reads, size, and bounded reads against the [NOAA open dataset](https://registry.opendata.aws/aiwp/) | Public read check passed |
| S3Mock | Signed object, conditional write, multipart upload, range read, and cleanup operations | Signed file operations passed against the local fixture |

A separate clean build from the six committed sibling repositories also
completed the PostgreSQL 16 and Kafka 3.9.1 recovery check. It verified six
events, two matching rows, their keys and hashes, and five Iceberg snapshots.
The run also exposed a KafkaJS 2.2.4 request-queue timer warning, reproduced
with a standalone producer and admin client on Node.js 24.

## Compare SQL text values

Run these queries in a fresh embedded database to check how the default
settings compare text. The third pair uses a precomposed é on the left and
an e followed by U+0301 on the right. The last comparison uses U+10000 and
U+E000 to distinguish code point order from UTF-16 code unit order.

```sql
SELECT 'A' = 'a' AS case_eq, 'e' = 'é' AS accent_eq,
       'é' = 'é' AS canonical_eq, 'ß' = 'ss' AS sharp_eq;
SELECT '𐀀' < '' AS supplementary_first;
```

Local results on Node.js 24.16.0, with 1 for true and 0 for false.

| Package | case_eq | accent_eq | canonical_eq | sharp_eq | supplementary_first |
| --- | ---: | ---: | ---: | ---: | ---: |
| `sqlite-typescript` 0.1.0 | 0 | 0 | 0 | 0 | 0 |
| `duckdb-typescript` 0.1.0 | 0 | 0 | 0 | 0 | 0 |
| `postgres-database` 0.2.0 | 0 | 0 | 0 | 0 | 0 |
| `mysql-database-typescript` 0.2.0 | 1 | 1 | 1 | 0 | 1 |

These results describe string literals in these builds. For a join or a
unique key, repeat the comparison with the actual column types and
collations. Choose a shared normalization policy before moving keys
between engines.

## Configured cloud checks

| Service | Check | Status in this run |
| --- | --- | --- |
| Amazon S3 authenticated writes | [Signed S3 checks](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/interop/s3-authenticated.test.mjs) and [setup](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/docs/development.md#cloud-catalog-sandboxes) | Live AWS sandbox required |
| AWS Glue | [Cloud catalog checks](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/interop/cloud-catalogs.test.mjs) and [on-demand workflow](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/.github/workflows/cloud-interop.yml) | Sandbox catalog and scoped role required |
| Hosted Workers | [On-demand Worker and R2 check](https://github.com/Lakehouse-Typescript/iceberg-typescript/blob/main/.github/workflows/hosted-worker-interop.yml) | Cloudflare sandbox configuration and token required |

The local checks cover the scopes shown in the first table. Cloud runs provide
separate evidence for hosted services and their configured identities.

## Updating this page

When a workflow changes, update its row with the external package version,
scenario, and trigger shown by the workflow. Keep the matrix focused on
configured checks; CI results remain the evidence for each run.
