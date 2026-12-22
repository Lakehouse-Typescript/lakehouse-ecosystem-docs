# Lakehouse TypeScript ecosystem docs

Task-based documentation and a compatibility matrix for the TypeScript
streaming, lakehouse, query, and interoperability packages.

[Quick start](#quick-start) · [Guides](#guides) · [Development](#development)

## Quick start

Use Node.js 22.15 or newer. Start the local documentation site.

```sh
npm ci
npm run docs:dev
```

Open the local URL printed by VitePress.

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

## Development

Build and preview the documentation site from a local checkout.

```sh
npm ci
npm run docs:build
npm run docs:preview
```
