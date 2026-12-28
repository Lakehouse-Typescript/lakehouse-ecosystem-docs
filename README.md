# Lakehouse TypeScript — Data engineering guides and examples

Build data pipelines with Apache Kafka, Apache Iceberg, Delta Lake and Spark SQL. Each guide includes setup commands, a runnable example and an expected result.

Node.js 22.15+ · [Quick start](#quick-start) · [Features](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/FEATURES.md) · [Package map](docs/packages.md) · [Task index](docs/tasks.md) · [Guide](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/GUIDE.md)

## Quick start

Choose a workflow to run locally. Each package README links to its first example, feature overview and setup instructions.

| Try locally | What you’ll see |
| --- | --- |
| [Maintain a live sales dashboard](docs/guides/lakehouse-engines.md) | Orders travel through HTTP and gRPC, a reviewed branch, an incremental SQL view and file compaction. |
| [Read Delta rows with Spark and Iceberg](docs/guides/delta-spark-iceberg.md) | Two order IDs and an up-to-date Iceberg mirror. |
| [Share an Iceberg table across Go, TypeScript and C#](docs/guides/iceberg-local.md) | The same null and 64-bit ID in three independent readers. |
| [Query a local PostgreSQL server](docs/guides/postgres-local.md) | A parameterized query returning `42`. |
| [Record a job in Marquez](docs/guides/openlineage-marquez.md) | The saved job name `daily_sales`. |

## Preview the documentation

From the repository root, install the dependencies and start VitePress.

```sh
npm ci
npm run docs:dev
```

Open the local URL printed by VitePress. Run `npm run docs:build` to check links and build the static site.

## Guides

[Architecture](docs/architecture.md) · [Compatibility](docs/compatibility.md) · [Test local packages together](GUIDE.md#test-local-packages-together) · [Package and README conventions](GUIDE.md#package-and-readme-conventions) · [Release checks](GUIDE.md#check-a-public-api-before-release)
