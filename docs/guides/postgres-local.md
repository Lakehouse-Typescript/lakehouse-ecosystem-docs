---
title: "Query a local PostgreSQL server from TypeScript"
description: "Start PostgreSQL on a local port, send a parameterized query through a TypeScript wire client, and check the returned value."
---

# Query a local PostgreSQL server

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Start a PostgreSQL server on a free loopback port, send a parameterized query
through the wire protocol, and close both ends. The script removes its data
directory after the server stops.

Use `postgres-database` for the SQL engine. Its embedded API can run queries
in one process. Use `postgres-protocol` alone to connect to an existing
PostgreSQL server. This example uses both to exercise a real client connection.

Run the server as a regular user. The example generates a fresh password
and binds to `127.0.0.1` for this local session.

## Install

Use Node.js 24 and npm in an empty directory.

```sh
npm init -y
npm install postgres-database postgres-protocol
```

## Run the example

Save `postgres.mjs` in the directory where you ran `npm init`.

```js
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Server } from 'postgres-database';
import { PostgresProtocolClient } from 'postgres-protocol';

const dataDir = await mkdtemp(join(tmpdir(), 'orders-'));
const host = '127.0.0.1';
const password = crypto.randomUUID();
let server;
try {
  server = await Server.start({ dataDir, host, port: 0, init: { password } });
  const client = await PostgresProtocolClient.connect({
    host, port: server.port, user: 'postgres', database: 'postgres', password,
  });
  try {
    const [result] = await client.query('SELECT $1::int + 1 AS total', [41]);
    console.log(result.rows[0][0]);
  } finally {
    await client.close();
  }
} finally {
  await server?.stop();
  await rm(dataDir, { recursive: true, force: true });
}
```

```sh
node postgres.mjs
```

Expected output

```text
42
```

## What to check

The client returns the first row as an array of text values. Change `[41]`
to `[99]` and run the file again to see `100`. For a persistent database,
choose a stable `dataDir` and keep that directory after shutdown.
