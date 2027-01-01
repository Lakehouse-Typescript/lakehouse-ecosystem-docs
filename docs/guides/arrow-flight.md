---
title: "Serve a Parquet report over Flight SQL"
description: "Query paid orders with DataFusion, then read the same Arrow batches in TypeScript and Python with exact 64-bit IDs and nulls."
---

# Serve a Parquet report over Flight SQL

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Write three orders to a temporary Parquet file and serve the two paid orders
over a local gRPC connection. The clients need just the server address and
the report's SQL text. The file stays with the server.

```sql
SELECT order_id, cents, note FROM orders WHERE paid ORDER BY order_id
```

## Run the TypeScript example

Use Node.js 22.19 or later and current local checkouts of `parquet-typescript`,
`datafusion-typescript`, `arrow-typescript` and `arrow-flight` alongside
`lakehouse-ecosystem-docs`. Start in the documentation checkout. These
commands package the four local builds together in a fresh directory.

```sh
root=$(cd .. && pwd)
demo=$(mktemp -d)
cp examples/flight-sql/orders.mts examples/flight-sql/client.py "$demo/"
for package in parquet-typescript datafusion-typescript arrow-typescript arrow-flight; do
  (cd "$root/$package" && npm ci && npm pack --silent --pack-destination "$demo") || exit 1
done
cd "$demo"
printf '%s\n' '{"private":true,"type":"module"}' > package.json
npm install ./*.tgz
node orders.mts
```

```text
Flight SQL returned 2 Arrow batches
1 | 1300 | null
9007199254740993 | 4200 | café
```

The example sets a batch size of one so you can see both deliveries.
`FlightSqlClient.query()` checks each batch as it arrives. A second execution
gives a fresh ticket to a separate DataFusion session.

```ts
const info = await sql.execute(report)
const ticket = info.endpoint[0]?.ticket
assert.ok(ticket)
const copy = await consumer.fromArrow(flightDataToIpcStream(flight.doGet(ticket)))
const rows = await copy.toRows({ integers: 'bigint' })
```

`flightDataToIpcStream` passes the encoded Arrow buffers to DataFusion.
`fromArrow` collects the report into an in-memory frame. Reading its 64-bit
IDs as `bigint` preserves the final digit of `9007199254740993`.

## Check the same report with Python

In the same directory, install the ADBC Flight SQL driver and PyArrow.
Set `FLIGHT_PYTHON` to run the Python client while the server is listening.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install adbc-driver-flightsql pyarrow
FLIGHT_PYTHON="$PWD/.venv/bin/python" node orders.mts
```

The final line reads `Python ADBC verified both paid orders`. The client
opens its own connection with `autocommit=True` and checks the Arrow ID
type, both values, the null and the accented text.

## Adapt the report

In [orders.mts](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/examples/flight-sql/orders.mts),
`flightSqlQueryService` matches the exact SQL text to a registered query.
Add another entry to the map to publish another report. Schema discovery
reads the first IPC message. Redeeming the ticket starts the query scan.

The server binds to a free port on `127.0.0.1`. Each run closes its clients
and server and removes its temporary Parquet file. The installed packages
and [Python client](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/blob/main/examples/flight-sql/client.py)
stay in `$demo` for the next run.

## Keep a live leaderboard

The [sales leaderboard](https://github.com/Lakehouse-Typescript/lakehouse-ecosystem-docs/tree/main/examples/flight-leaderboard)
sends paid orders from an Avro container through Parquet and Flight SQL.
Flink ranks each new sale as Arrow batches arrive. Compare the live RocksDB
view with a snapshot taken while two shops shared second place.
