---
title: "Query Delta Lake with Spark SQL and Apache Iceberg"
description: "Write two orders to Delta Lake, query one order with Spark SQL, and verify both IDs through an Apache Iceberg mirror using TypeScript."
---

# Read Delta rows with Spark and Iceberg

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Write two orders to a local Delta table. Query the European order with Spark,
then read both IDs through an Iceberg mirror. Each run uses a fresh temporary
folder and removes it when the session ends.

For a Delta-only application, install `delta-typescript`. Add `spark-typescript`
and `spark-sql` to use `SparkSession`. The example also imports
`xtable-typescript` to write Iceberg metadata and `iceberg-typescript` to
read it. All five packages run in one Node.js process.

## Install

Use Node.js 24 and npm in an empty directory.

```sh
npm init -y
npm install delta-typescript spark-typescript spark-sql xtable-typescript iceberg-typescript
```

## Run the example

Save `orders.mjs` in the directory where you ran `npm init`.

```js
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTable, s } from 'delta-typescript';
import { SparkSession } from 'spark-typescript/sql';
import { syncDeltaToIceberg } from 'xtable-typescript';
import { LocalTable } from 'iceberg-typescript/table';

const path = await mkdtemp(join(tmpdir(), 'orders-'));
const spark = new SparkSession();
try {
  const orders = await createTable(path, s.struct({ id: s.long(), region: s.string() }));
  await orders.append([{ id: 1n, region: 'EU' }, { id: 2n, region: 'US' }]);
  const rows = await spark.read.delta(path).filter("region = 'EU'").select('id').collect();
  console.log('EU order', rows[0][0]);

  const sync = await syncDeltaToIceberg(path);
  const mirror = await LocalTable.open(join(path, '_iceberg'));
  const ids = [];
  for await (const row of mirror.scan({ columns: ['id'] })) ids.push(row.id);
  console.log(sync.status, ids.sort());
  console.log((await syncDeltaToIceberg(path)).status);
} finally {
  await spark.stop();
  await rm(path, { recursive: true, force: true });
}
```

```sh
node orders.mjs
```

Expected output

```text
EU order 1n
created [ 1n, 2n ]
up-to-date
```

## What to check

The `n` suffix marks a JavaScript `bigint`. Spark returns positional rows,
so the first ID is `rows[0][0]`. The Iceberg scan returns named fields,
so the same value is `row.id`.

The mirror stores metadata under `_iceberg` and points at the original Parquet
files. Keep Delta as the writer for this example. After each append, run
`syncDeltaToIceberg(path)` again and reopen the mirror. The last call above
returns `up-to-date` because the Delta version is unchanged.

[Replay a published report](/guides/publication-replay) to keep the original
Delta and Iceberg schemas through a rename and resume both readers after a restart.
