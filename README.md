# Lakehouse TypeScript — Data engineering guides

Build TypeScript data pipelines with Kafka, Apache Iceberg, Delta Lake, and Spark SQL using runnable examples. Each local example below lists the packages to install, the script to run, and the result to check.

Node.js 22.15.0+ · [Package map](docs/packages.md)

[Quick start](#quick-start) · [Local packages](#test-local-packages-together) · [Features](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/FEATURES.md) · [Guides](#guides) · [Development](#development)

| Try locally | What you’ll see |
| --- | --- |
| [Read Delta rows with Spark and Iceberg](docs/guides/delta-spark-iceberg.md) | Two order IDs and an up-to-date Iceberg mirror. |
| [Share an Iceberg table across Go, TypeScript and C#](docs/guides/iceberg-local.md) | The same null and 64-bit ID in three independent readers. |
| [Query a local PostgreSQL server](docs/guides/postgres-local.md) | A parameterized query returning `42`. |
| [Record a job in Marquez](docs/guides/openlineage-marquez.md) | The saved job name `daily_sales`. |

## Quick start

Choose a local example from the table above. To preview the documentation site,
use Node.js 22.15 or newer in this repository.

```sh
npm ci
npm run docs:dev
```

Open the local URL printed by VitePress. Local search includes the guides
and package reference. To check links and render the static site in one
pass, run `npm run docs:build`. Preview that build with `npm run docs:preview`.

### Check a data path

For a first round trip, use the [PostgreSQL guide](docs/guides/postgres-local.md).
It starts a temporary server on a free port, binds `41` as a query parameter,
and prints `42`. The script closes the client and server and removes the
temporary database, so you can repeat it in the same directory.

### Verify a table across engines

Run the [Delta, Spark and Iceberg guide](docs/guides/delta-spark-iceberg.md)
to check one write through two readers. Spark filters the orders by region.
The Iceberg scan selects the ID column for both orders. Repeat the sync on
the same Delta version to check that the mirror is already current.

## Guides

Start with the [task index](docs/tasks.md), [package map](docs/packages.md),
[architecture](docs/architecture.md), or [compatibility matrix](docs/compatibility.md).
The [site home](docs/index.md) links the full guide collection.

The site uses VitePress 1.6.4 and its built-in local search. Package-level
guides remain the detailed reference for each library; this site organizes
those capabilities around end-to-end engineering tasks.

The [recovery check](examples/recovery-check/README.md) runs the Kafka,
Iceberg, Flink, and SQL stack locally with forced consumer restarts.
The [PostgreSQL CDC check](examples/postgres-cdc/README.md) verifies recovery
through Kafka, Iceberg, and MCP.
The [compatibility report](docs/compatibility.md) records published package
results and cloud verification scope. Run `npm run check:release-train`
to check the current published README installs and sibling versions.
The report also covers packing and checking coordinated local candidates.

## Test local packages together

[Connect independent packages](docs/guides/independent-packages.md) walks through
Parquet range reads, SQL dataframes, row streams and checkpointed change feeds.
The local `--strict-api` check selects workflows from the archives you supply.

Place one tarball per package in a `candidates` directory. Use trusted builds
since npm runs their install scripts. From this repository, run

```sh
npm run check:packages -- --individual --types ./candidates/*.tgz
```

`--individual` first installs each tarball in a fresh project with its
published dependencies. The combined check installs all candidates together,
checks strict peers, loads every package, and flags duplicate copies.
`--types` also compiles the imports with strict TypeScript and Node types.
Use the combined check alone to try a coordinated release before publishing
its dependencies. Add `--metadata` to verify that both ES modules and CommonJS
can read each installed version from `<package>/package.json`. The strict API
check discovers published `/errors` entry points and compares their classes
with the package roots. Each command has a ten-minute time limit by default.
For a large local release set, `--timeout-ms 1800000` gives each command
up to thirty minutes.

Include `delta-typescript`, `spark-typescript`, `spark-sql`, `xtable-typescript`,
and `iceberg-typescript` to write Delta rows, read them with Spark, and check
the Iceberg mirror after each append. Everything runs locally.

## Package and README conventions

Start with the project name, its supported runtime, and a link to the npm
package or local setup. Link back to this ecosystem guide. Follow with a short
description, the first working example, and links to project-specific guides,
development instructions, and licensing.

Link to `FEATURES.md` from the README navigation using the full GitHub URL
so the link also works on npm. Group capabilities by task and link to working
examples. Keep the guide focused on what a reader can do today.

Use the published package name in install commands. For a subpath such as
`x402-typescript/core`, install `x402-typescript` and import the subpath.
For a source build, give the working directory and build steps.

Keep the package description, keywords, license, runtime range, repository,
homepage, and bug tracker current. Include the repository directory for each
workspace package. Add the project to the [package map](docs/packages.md)
under the task it helps users complete.

## Check a public API before release

Run these checks locally with archives from `npm pack`. Supply a named entry
for each adapter you want to load. Include its optional provider in the
consumer when the provider is required.

```sh
node scripts/check-package-set.mjs --strict-api --individual ./airbyte-typescript-*.tgz ./debezium-*.tgz
node scripts/check-package-set.mjs --strict-api --entry debezium/server ./debezium-*.tgz ./flink-typescript-*.tgz
node scripts/check-package-set.mjs --types --entry iceberg-typescript/package.json ./iceberg-typescript-*.tgz
node scripts/check-package-set.mjs --strict-api --individual ./iceberg-sql-*.tgz ./spark-sql-*.tgz
```

The Airbyte and Debezium pair installs the Google Pub/Sub SDK for the combined check. Individual checks use each package’s own dependencies.

`--strict-api` loads the named exports, checks declarations with exact
optional properties and indexed access checks, and compiles invalid calls
that TypeScript must reject. Each SQL package runs the same two-row fixture
through collected results, streamed rows and streamed batches.

Include `arrow-typescript`, `avro-type` and `parquet-typescript` to check the
same range adapter with all three formats. The check round-trips the exact
integer `9007199254740993n`, simulates a short response and verifies that
cancellation preserves the caller’s reason even when the transport fails.

Add `--individual` to exercise each archive alone before checking the combination.

## Development

### Solve a pricing problem across six packages

The [pricing example](scripts/check-numeric-pipeline.mts) starts with two
bundles of tea and coffee. SymPy evaluates the quantities, NumPy reverses the
rows, and SciPy solves for the unit prices using totals from a PyTorch tensor.
The prices are `3` and `5`. A pandas frame supplies the observations to a
nearest-neighbor model, which estimates `12` for the midpoint.

With these six checkouts beside this repository, run the example and check
its TypeScript types from here.

```sh
archives=$(mktemp -d)
for library in sympy numpy scipy pytorch pandas sklearn; do
  (cd "../$library-typescript" && npm ci && npm pack --pack-destination "$archives") || exit 1
done
npm run check:packages -- --strict-api "$archives"/*.tgz
```

### Preview the site

Build and preview the documentation site from a local checkout.

```sh
npm ci
npm run docs:build
npm run docs:preview
```

### Verify a candidate package

The release checks distinguish a local archive from a registry build with the
same version by comparing integrity values. They also detect older copies
nested under another package.

```sh
node --test scripts/release-train.test.mjs
```
