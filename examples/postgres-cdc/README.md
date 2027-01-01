# PostgreSQL CDC to Iceberg and MCP

[Project overview](../../README.md) · [Quick start](../../README.md#quick-start) · [Features](../../FEATURES.md) · [Guide](../../GUIDE.md)

This check captures a PostgreSQL snapshot and subsequent changes with Debezium,
publishes them to Kafka, and records them in an Iceberg event table. It kills
the source and sink after an Iceberg commit and before the Kafka checkpoint,
then resumes both processes. The check applies the events to a current-state
Iceberg table and queries it through the Lakehouse MCP server.

Use Node.js 24, a disposable PostgreSQL database with logical replication enabled,
and a Kafka broker that permits creating and deleting topics. The PostgreSQL
user needs permission to create schemas, publications, and replication slots.
The example creates uniquely named objects and removes them when it finishes.

For local package builds, place this repository alongside `debezium`,
`iceberg-typescript`, `iceberg-sql`, `iceberg-catalog`, `lakehouse-kafka`, and
`lakehouse-mcp`. Run the setup script from this directory. It builds and packs
the sibling checkouts and installs the resulting packages into the example.
The script runs `npm ci` and builds in isolated copies of the checkouts.

```sh
bash prepare-local.sh
export DEMO_PG_URL='postgresql://user:password@127.0.0.1:5432/demo'
export DEMO_KAFKA_BROKERS='127.0.0.1:9092'
npm run check
```

The output includes the event count, final row count, keys, row hashes, and
snapshot count. The check compares the MCP result with PostgreSQL and verifies
that each Kafka offset appears once. The temporary warehouse is removed after
the check. The example uses one Kafka partition to preserve event order.

The integration workflow runs the same check with PostgreSQL and Kafka services.
Manual runs can select a branch, tag, or commit from each sibling repository.
The workflow defaults to each repository's `main` branch.

KafkaJS 2.2.4 can emit `TimeoutNegativeWarning` on Node.js 24 while
scheduling its request queue. The same message occurs with a standalone
KafkaJS producer and admin client.
