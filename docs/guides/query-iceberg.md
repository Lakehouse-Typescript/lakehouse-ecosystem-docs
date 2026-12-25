# Query and refresh Iceberg tables

Choose a query path based on where the session runs:

- `iceberg-sql` provides TypeScript SQL sessions over registered Iceberg tables.
- `spark-sql` provides Spark SQL execution for Iceberg workflows.
- DuckDB and ClickHouse provide independent SQL-engine reads in the Iceberg
  interoperability scenarios.

For a complete local example, [write Delta rows and read the Iceberg mirror](/guides/delta-spark-iceberg).

## Use the current snapshot

An open session can hold a table snapshot. Refresh the registered table after
another writer commits, then run the next query against the new snapshot. The
package guides explain the refresh call for each session API:

- [`iceberg-sql` table freshness guide](https://github.com/Lakehouse-Typescript/iceberg-sql/blob/main/docs/api.md)
- [`spark-sql` Iceberg workflow guide](https://github.com/Lakehouse-Typescript/spark-sql/blob/main/docs/iceberg-workflows.md)
- [`iceberg-typescript` API](https://github.com/Lakehouse-Typescript/iceberg-typescript)

## Keep values exact

Use `bigint` for large Iceberg `long` values and preserve decimal precision
through the engine's decimal representation. TypeScript and Spark compatibility
scenarios compare large IDs and table snapshots across independent runtimes.
The compatibility matrix links those workflows and their version pins.
