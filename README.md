# Lakehouse TypeScript - Data pipeline examples with Kafka, Iceberg and Spark

Follow an order from a Kafka topic to a sales report, or read the same table from Go, TypeScript and C#. These local examples show how Apache Iceberg, Delta Lake, Spark SQL and other packages work together.

Node.js 22.15+ · [Quick start](#quick-start) · [Try a local package](#try-a-local-package) · [Find a command](#find-a-command) · [Package map](docs/packages.md) · [Task index](docs/tasks.md) · [Features](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/FEATURES.md) · [Guide](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/GUIDE.md) · [Apache 2.0](LICENSE)

## Quick start

Start with [a local PostgreSQL query](docs/guides/postgres-local.md) using Node.js 24 and npm. The script starts a server, passes `41` to `SELECT $1::int + 1`, prints `42` and removes its temporary files.

For a larger project, pick a guide below. Each lists the Node.js version and any other repositories you’ll need.

For examples with a `run-local.sh` helper, run `npm ci` in the listed sibling checkouts first. The helper builds those packages, installs their archives together in a temporary directory and runs the example. This lets you try changes before they reach npm.

### Query and share data

| Try locally | What you’ll see |
| --- | --- |
| [Read Delta rows with Spark and Iceberg](docs/guides/delta-spark-iceberg.md) | Spark selects the European order. An Iceberg mirror returns both order IDs. |
| [Run one order query in two engines](docs/guides/portable-orders.md) | Velox and DataFusion run the same Substrait plan over Arrow and return the same three order IDs. |
| [Serve Parquet over Flight SQL](docs/guides/arrow-flight.md) | TypeScript and Python read two paid orders and preserve a null and a 64-bit ID. |
| [Share an Iceberg table across Go, TypeScript and C#](docs/guides/iceberg-local.md) | Go writes two rows. TypeScript and C# read the same null and the exact ID `9007199254740993`. |
| [Search one ledger export](docs/guides/ledger-search.md) | Airflow gives Doris and Lance the same ClickHouse export. A SQL query verifies the nearest match. |

### Track sales and trace reports

| Try locally | What you’ll see |
| --- | --- |
| [Maintain a live sales dashboard](docs/guides/lakehouse-engines.md) | A review renames Oslo to Bergen. The SQL view picks up four more orders and keeps the same totals after compaction. |
| [Stream a live sales leaderboard](examples/flight-leaderboard/) | Compare a tie for second place with the latest RocksDB view, where Paris leads with 1,450 cents. |
| [Record a job in Marquez](docs/guides/openlineage-marquez.md) | An OpenLineage event creates the job `daily_sales`. |
| [Trace a paid order from Flink to Flight SQL](docs/guides/order-lineage.md) | Follow an updated order into Oslo’s 3,000-cent total and inspect the dbt models in Marquez. |

### Resume a pipeline

| Try locally | What you’ll see |
| --- | --- |
| [Resume an order sync](docs/guides/order-changes.md) | Airbyte replays SQLite changes through Arrow files. One order remains with its exact ID and decimal amount. |
| [Replay orders across schema versions](docs/guides/evolving-orders.md) | Camel upgrades Avro events. After Kafka restarts, Delta keeps the history and Cassandra serves the latest order. |
| [Reopen a report after an S3 overwrite](docs/guides/snapshot-query.md) | A worker reopens the original Parquet and Arrow objects and joins three orders through MCP. |
| [Replay a Delta and Iceberg publication](docs/guides/publication-replay.md) | Both readers reopen a saved version after a column rename and resume from a Lakeflow checkpoint. |
| [Replay a shipment export](docs/guides/shipment-replay.md) | A versioned S3 receipt lets Doris and Lance recover the original five shipments after a new upload. |

## Try a local package

Use a checkout to try a change before it reaches npm. With `arrow-typescript` next to this repository, run these commands from the documentation root.

```sh
app=$(mktemp -d)
(cd ../arrow-typescript && npm install && npm pack --silent --pack-destination "$app")
npm --prefix "$app" install "$app"/*.tgz
(cd "$app" && node --input-type=module -e "import { tableFromArrays } from 'arrow-typescript'; console.log(tableFromArrays({ id: [1, 2] }).numRows)")
```

The temporary app loads the packed library and prints `2`, the number of rows in the table. Use `npm run check:packages -- "$app"/*.tgz` to check the dependency tree and imports. For a pipeline with several local builds, [pack the projects together](docs/guides/independent-packages.md#try-local-builds).

## Find a command

Use the [package map](docs/packages.md) to pick a project by task. Follow a package link to its quick start or use the last column for CLI instructions and library examples.

If you have sibling checkouts, search their npm commands from this directory. The lookup reads package manifests, so it works before you build the projects.

```sh
npm run --silent check:cli -- --workspace .. --list --filter parquet
```

The result shows that `parquet-typescript` provides `geoparquet`. In any CLI checkout, run `npm run build` once after installing dependencies. Then use the same commands to explore the local build.

```sh
npm run --silent cli -- --help
npm run --silent cli -- --version
```

For packages with several tools, run `npm run` to list additional commands. For example, in the FFmpeg checkout, use `npm run --silent cli:ffprobe-ts -- --help` to explore media inspection.

Omit `--filter parquet` to list every command and alias. To [check a local build](GUIDE.md#check-command-line-tools), omit `--list` and keep the filter.

## Run and check examples

Open the [package map](docs/packages.md#run-a-demo) and choose a **Demo** link to read the source. Follow the project’s setup instructions, then run `npm run demo` in its checkout.

To check the examples across sibling checkouts, run `npm run check:examples` from this repository. It reads the demo scripts, checks source paths and compares linked quick starts with their README code blocks. The check runs offline and leaves the examples untouched. Use `npm run check:examples -- --workspace /path/to/checkouts` to choose another directory.

## Check local dependencies

From this repository, run `npm run check:dependencies` to compare sibling package versions with their declared lower bounds and check direct dependencies against npm lockfiles. The check runs offline. To select a different parent directory, use `npm run check:dependencies -- --workspace /path/to/checkouts`.

## Preview the documentation

To preview the guides locally, start VitePress from the repository root.

```sh
npm ci
npm run docs:dev
```

Open the URL VitePress prints. To check links and build the static site, run `npm run docs:build`.

## Guides

[Architecture](docs/architecture.md) · [Compatibility](docs/compatibility.md) · [Test local packages together](GUIDE.md#test-local-packages-together) · [Package and README conventions](GUIDE.md#package-and-readme-conventions) · [Release checks](GUIDE.md#check-a-public-api-before-release)
