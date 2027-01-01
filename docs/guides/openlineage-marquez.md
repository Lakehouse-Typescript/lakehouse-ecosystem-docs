---
title: "Track data lineage with OpenLineage and Marquez"
description: "Create an OpenLineage job event in TypeScript, send it to an in-memory Marquez server, and look up the job by namespace."
---

# Record a job in Marquez

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Create an OpenLineage event for a job that reads orders and writes sales.
Send it to an in-memory Marquez instance and look up the job by namespace.

Use `openlineage` to construct events for your existing collector. Add
`marquez-typescript` to store and query events locally. This example uses
the optional PGlite dependency installed by npm and passes the application’s
`fetch` handler directly to the client.

## Install

Use Node.js 24 and npm in an empty directory.

```sh
npm init -y
npm install marquez-typescript openlineage
```

## Run the example

Save `lineage.mjs` in the directory where you ran `npm init`.

```js
import { createRunEvent, createRunId } from 'openlineage';
import { Marquez, MarquezClient } from 'marquez-typescript';
import { PgliteDatabase } from 'marquez-typescript/pglite';

const app = await Marquez.create({ database: await PgliteDatabase.open() });
try {
  const client = new MarquezClient({ fetch: app.fetch });
  const event = createRunEvent({
    eventType: 'COMPLETE',
    producer: 'https://example.org/jobs',
    run: { runId: createRunId() },
    job: { namespace: 'shop', name: 'daily_sales' },
    inputs: [{ namespace: 'shop', name: 'orders' }],
    outputs: [{ namespace: 'shop', name: 'sales' }],
  });
  await client.emit(event);
  const { items } = await client.listJobs('shop').page();
  console.log(items.map(job => job.name));
} finally {
  await app.close();
}
```

```sh
node lineage.mjs
```

Expected output

```text
[ 'daily_sales' ]
```

## What to check

The result comes from `listJobs`, so it checks that Marquez stored the event.
Each run starts with a fresh in-memory database. To keep the history, follow
the [Marquez server guide](https://github.com/Lakehouse-Typescript/marquez-typescript#start-a-server)
and create the client with `{ url: 'http://localhost:5000' }`.
