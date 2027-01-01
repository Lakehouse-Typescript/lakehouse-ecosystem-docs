# Lakehouse workflows and package development

[Project overview](README.md) · [Quick start](README.md#quick-start) · [Features](FEATURES.md)

- [Verify example results](#verify-example-results)
- [Guides](#guides)
- [Check command-line tools](#check-command-line-tools)
- [Test local packages together](#test-local-packages-together)
- [Package and README conventions](#package-and-readme-conventions)
- [Check a public API before release](#check-a-public-api-before-release)
- [Development](#development)

## Verify example results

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

## Check command-line tools

Use `--list` to look up command names, packages and entry points before
building. A case-insensitive `--filter` matches part of a package or
command name. For example, both searches below find `geoparquet`.

```sh
npm run --silent check:cli -- --workspace .. --list --filter parquet-typescript
npm run --silent check:cli -- --workspace .. --list --filter geoparquet
```

Run `-h` or `--help` on its own for usage, options and examples. Run
`--version` to identify the installed tool. Compatibility tools may also
show the upstream version. A short flag can have a command-specific meaning
alongside other arguments. For example, `browser-ts -h` shows help and
`browser-ts render index.html page.png -h 720` sets the viewport height.

Include the name the user invoked in the usage line and examples. When
several names share a command, you can also list the aliases directly
below the usage line. Handle these flags before opening a database,
starting a service or reading standard input. Send help and version text
to stdout and exit successfully. Send an invalid option and a usage hint
to stderr and return a nonzero exit status. Keep stdout available for
command results, including JSON and binary data.

Build the packages you want to check, then pass their directories to the
local checker. It exercises every installed command name from each
`package.json`, including aliases. You can also pass a JavaScript entry
point or a native executable. Use trusted builds. The `--workspace` option
selects visible Git repositories directly under a directory that publish
npm commands. Pass additional worktrees and nested checkouts by path.

```sh
npm run check:cli -- --workspace ..
npm run check:cli -- --workspace .. --filter geoparquet
npm run check:cli -- ../iceberg-typescript ../tableflow
npm run check:cli -- ../clickhouse-typescript/dist/main.js
```

The checker gives each command a fresh working directory, home and
temporary directory. It keeps stdin open so tools that read from a pipe
must handle flags before waiting for input. It checks both output streams
and the exit status, reports files left in the working directory or home
and removes the temporary files.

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

Open with the project name and the task it helps a reader complete. Give a
short example of what they can build. Put the runtime, npm package when
published, quick start, features, guides, ecosystem and license together
under the introduction. Include notices where applicable.

Show a working example with its expected result, then link to more tasks
and development instructions. Describe supported workflows directly and
keep setup requirements next to the steps that use them.

Link **Quick start** to the first runnable example. For a command-line
tool, add a **CLI** link and show how to get help, check the version and
run a useful command. Distinguish the installed command from the entry
point in a built checkout. For a library, add a **Next step** link to a
second example that builds on the first.

Link to `FEATURES.md` from the README navigation using the full GitHub URL
so the link also works on npm. Group capabilities by task and link to working
examples. Keep the guide focused on what a reader can do today.

Use the published package name in install commands. For a subpath such as
`x402-typescript/core`, install `x402-typescript` and import the subpath.
For a source build, give the working directory and build steps.

Keep the package description, keywords, license, runtime range, repository,
homepage, and bug tracker current. Include the repository directory for each
workspace package. Include the README, feature list, available guide, license
and notices in the package. Run `npm pack --dry-run` from a checkout to
review the file list and check the entry points before release.

Add the project to the [package map](docs/packages.md) under the task it
helps users complete. Link the package name to its quick start and the
command or example to the matching README section.

## Check a public API before release

To draft a changelog, compare two built directories of the same npm package.
Each directory should include its manifest, declarations and type dependencies.

```sh
npm run --silent diff:api -- ./previous/package ./candidate/package > api-changes.md
```

The report groups added, changed and removed ESM entry points and exported
declarations. It follows re-exports and ignores comment edits. Review each
signature change for its effect on callers, then add a migration example to
the release notes. The consumer checks below cover runtime behavior and
type relationships that require compiling a caller.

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

For packages with explicit `module-sync` exports, the same command opens
every concrete synchronous entry twice in fresh Node.js processes. One
starts with `require()` and the other with `import()`. Both verify that the
loaders share exported functions, objects and classes by identity.

Pair `arrow-typescript` 0.3 or later with any of `ducklake-typescript`,
`spark-sql`, `trino-typescript`, `onnx-typescript` and `sklearn-typescript`
to exercise sliced run-end encoded columns in IPC files and streams. The
checks cover adjacent 64-bit IDs, repeated nulls, two-row SQL pages and
feature scaling. Trino and DuckLake read a signed decimal with 38 digits.
DuckLake also verifies nanosecond instants. The checker compiles calls to
each supplied consumer with the table type returned by `tableFromIPC`.
[Exchange a PyArrow ledger](docs/guides/independent-packages.md#exchange-a-pyarrow-ledger)
to compare both JavaScript readers on a Python producer's data.

Include `arrow-typescript`, `avro-type` and `parquet-typescript` to check the
same range adapter with all three formats. The check round-trips the exact
integer `9007199254740993n`, simulates a short response and verifies that
cancellation preserves the caller’s reason even when the transport fails.

Add `--individual` to exercise each archive alone before checking the combination.

Include `sqlglot-typescript`, `openlineage` and `marquez-typescript` together
to [trace sales columns back to orders](scripts/check-column-lineage.mts).
The check follows a view into an INSERT, sends both run events in one batch
and reads the saved column graph from an in-memory Marquez server.

Include `delta-typescript`, `opensharing-typescript`, `lakeflow` and
`iceberg-typescript` to [replicate shared orders](scripts/check-shared-changes.mjs).
The check interrupts a read between files in one commit, resumes with a larger
page size and verifies the exact rows in Iceberg after each update.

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
