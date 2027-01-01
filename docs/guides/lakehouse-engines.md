# Maintain a live sales dashboard

[Task index](../tasks.md) · [Package map](../packages.md) · [Compatibility](../compatibility.md)

Send orders to Delta Lake, keep store locations in an Iceberg REST catalog and serve revenue by city. The example uses local data, an authenticated loopback server and a temporary workspace. It compares the maintained view against a fresh SQL join and two independently published tables.

## Run the example

Use Node.js 22.18 or later. Place the projects in sibling directories. Use the folder name `delta typescript` for the Delta checkout. From the parent directory, install dependencies and build each project.

```sh
for package in 'delta typescript' iceberg-typescript iceberg-catalog enzyme-typescript \
  lakebranch-typescript lakepilot-typescript zerobus-typescript lakeflow-typescript \
  reyden-typescript optima-typescript
do
  (cd "$package" && npm ci && npm run build) || exit 1
done
cd lakehouse-ecosystem-docs
npm run check:lakehouse
```

The runner reads each checkout's package name from its manifest. The Lakebranch, Lakepilot and Lakeflow imports use `lakebranch`, `lakepilot` and `lakeflow`. The runner uses each package's public entry point and removes its temporary directories when finished. For an installed consumer, pass archives for all ten libraries to `npm run check:packages -- --strict-api`. The package check runs the same TypeScript example and validates its public types.

## Follow an order

| Stage | What the example checks |
| --- | --- |
| Zerobus | One order with a 64-bit ID arrives over HTTP. A gRPC retry returns the original commit receipt. |
| Enzyme | A SQL view joins the orders with stores and computes revenue and order count by city. |
| Lakebranch | A review renames Oslo to Bergen across two catalog tables. Both changes become visible in one transaction. A second review corrects a Delta order. |
| Lakeflow | A quality check fails the first attempt. The next run replays the changed groups and commits the cursor. Separate merge deliveries publish the result to Iceberg and Delta. |
| Reyden | A dashboard reads the saved view, the two published tables and a fresh join. The example checks all four answers. |
| Optima and Lakepilot | Four lookups supply a workload profile. Lakepilot checks a maintenance preview against the current table version and compacts small files. Spark and DataFusion read the same published results through Optima. |

An open Delta review defers Lakepilot vacuum. A private Iceberg reference preserves the reviewed history. Drop each review after publication to release its retention guard. Lakebranch publishes tables in one REST catalog atomically. Mixed-format merges use explicit, resumable publication with individual commits.

## Verify the totals

| City | Initial cents | After the reviews | After four more orders and compaction |
| --- | ---: | ---: | ---: |
| Berlin | 2,500 | 2,500 | 2,500 |
| Oslo, renamed Bergen | 1,800 | 1,900 | 2,300 |

Enzyme reads the four additional orders and updates one result group. Compaction changes the Delta version and preserves both totals. The next refresh sends zero changes to either destination.

## Use the same view twice

Build a view once and give each consumer its own checkpoint or cache. In the example, `engine` has a Delta registration named `orders` and a catalog registration named `stores`.

```ts
const view = engine.view('sales', `
  SELECT s.city, SUM(o.cents) AS revenue, COUNT(*) AS n
  FROM orders o JOIN stores s ON o.shop = s.id
  GROUP BY s.city ORDER BY s.city
`);
const job = new Pipeline('retail', { checkpoint: './jobs.sqlite' });
job.incrementalView('sales', view);
await job.run();

const dashboard = new Reyden().registerSnapshot('sales', signal => view.snapshotProvider(signal));
const result = await dashboard.query('SELECT * FROM sales ORDER BY revenue DESC');
```

To deliver physical tables, connect `view.changes(['city'])` to a Lakeflow stream and call `deliver` with a distinct name for each destination. Start each projection with an empty table and use the same group keys for each merge.

The complete example lives in `scripts/check-lakehouse-engines.mts` in this documentation checkout.
