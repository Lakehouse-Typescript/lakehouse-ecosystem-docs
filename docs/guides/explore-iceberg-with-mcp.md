---
title: "Query Apache Iceberg with an MCP client"
description: "Connect lakehouse-mcp to an Iceberg REST catalog, inspect schemas and snapshots, and run bounded read-only SQL queries."
---

# Explore Iceberg with MCP

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Use `lakehouse-mcp` to let an MCP client discover Iceberg tables, inspect
schemas and snapshots, and run bounded read-only queries. The server uses
`iceberg-typescript` for the catalog and `iceberg-sql` for queries.

## Connect the client

Use Node.js 22.15 or later. Add this entry to your client's MCP configuration
and substitute your catalog settings.

```json
{
  "mcpServers": {
    "lakehouse": {
      "command": "npx",
      "args": ["--yes", "lakehouse-mcp"],
      "env": {
        "ICEBERG_CATALOG_URL": "https://catalog.example.com",
        "ICEBERG_WAREHOUSE": "analytics",
        "ICEBERG_TOKEN": "your-short-lived-read-token"
      }
    }
  }
}
```

Choose a catalog identity with read-only access. The
[lakehouse-mcp project](https://github.com/Lakehouse-Typescript/lakehouse-mcp)
covers additional catalog and storage authentication options.

## Discover and query

Ask the client to call `list_namespaces`, then `list_tables` for a returned
namespace. Use `describe_table` to inspect the selected table. For an
`analytics.orders` table with a `region` column, a `query_table` call can use
these arguments.

```json
{
  "namespace": ["analytics"],
  "table": "orders",
  "sql": "SELECT region, count(*) AS orders FROM lakehouse_table GROUP BY region ORDER BY orders DESC",
  "maxRows": 20
}
```

Use `read_metadata_table` to find snapshot IDs and refs. Pass a `snapshotId`
or `ref` to `read_table` or `query_table` to revisit a saved version. See
[query and refresh Iceberg tables](/guides/query-iceberg) for other query paths.
