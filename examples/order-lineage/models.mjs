import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FlightClient, FlightServer, FlightSqlClient, flightSqlQueryService } from 'arrow-flight'
import { SessionContext } from 'datafusion-typescript'
import { DbtRunner } from 'dbt-typescript'
import { withDataFusion } from 'dbt-typescript/adapter/datafusion'
import { Marquez, MarquezClient, datasetNode } from 'marquez-typescript'
import { PgliteDatabase } from 'marquez-typescript/pglite'
import { HttpTransport, OpenLineageClient } from 'openlineage'
import { createDbtRunEvents } from 'openlineage/dbt'
import { checkoutOrders } from './orders.mjs'
import { writeParquet } from 'parquet-typescript'

// Keep the entire demonstration local, including dbt telemetry.
process.env.DO_NOT_TRACK = '1'
const project = await mkdtemp(join(tmpdir(), 'shop-models-'))
const ctx = new SessionContext()

async function build() {
  const file = join(project, 'orders.parquet')
  await writeFile(file, writeParquet([
    { name: 'order_id', type: 'long', required: true },
    { name: 'shop', type: 'string', required: true },
    { name: 'cents', type: 'int', required: true },
    { name: 'paid', type: 'boolean', required: true },
  ], await checkoutOrders(project)))
  await ctx.registerParquet('checkout_orders', file)

  const files = {
    'dbt_project.yml': "name: shop\nversion: '1.0'\nconfig-version: 2\nprofile: shop",
    'profiles.yml': `shop:
  target: local
  outputs:
    local: {type: datafusion, path: ':memory:', database: datafusion, schema: public}`,
    'models/sources.yml': `version: 2
sources:
  - name: raw
    schema: public
    tables: [{name: orders, identifier: checkout_orders}]`,
    'models/paid.sql': `{{ config(materialized='ephemeral') }}
      select * from {{ source('raw', 'orders') }} where paid`,
    'models/totals.sql': `{{ config(materialized='table', alias='paid_by_shop') }}
      select shop, sum(cents) as revenue, max(order_id) as last_id
      from {{ ref('paid') }} group by shop`,
    'models/report.sql': `{{ config(materialized='view') }}
      select shop, revenue, last_id from {{ ref('totals') }}`,
    'tests/positive_revenue.sql': "select * from {{ ref('report') }} where revenue <= 0",
  }
  for (const dir of ['models', 'tests']) await mkdir(join(project, dir))
  for (const [name, contents] of Object.entries(files)) await writeFile(join(project, name), contents + '\n')

  const result = await withDataFusion(ctx, () => new DbtRunner().invoke(
    ['build', '--quiet'], { projectDirectory: project, profilesDirectory: project },
  ))
  assert.ok(result.success, result.exception?.message)
  const status = new Map(result.result.map(r => [r.unique_id, r.status]))
  assert.equal(status.get('model.shop.paid'), 'no-op')
  assert.equal(status.get('test.shop.positive_revenue'), 'pass')
  console.log('dbt built paid_by_shop and report. The positive revenue test passed.')
}

async function query() {
  const sql = 'SELECT shop, revenue, last_id FROM report ORDER BY revenue DESC'
  const server = new FlightServer(flightSqlQueryService(new Map([[sql, ctx.sql(sql)]])))
  let flight
  try {
    const port = await server.start('127.0.0.1:0')
    flight = new FlightClient(`127.0.0.1:${port}`)
    const rows = []
    for await (const batch of new FlightSqlClient(flight).query(sql)) rows.push(...batch)
    assert.deepEqual(rows, [
      { shop: 'Oslo', revenue: 3000n, last_id: 9007199254740993n },
      { shop: 'Lima', revenue: 2100n, last_id: 2n },
    ])
    for (const row of rows) console.log(`${row.shop} | ${row.revenue} cents | last order ${row.last_id}`)
  } finally {
    flight?.close()
    await server.close()
  }
}

async function trace() {
  const artifact = async name => JSON.parse(await readFile(join(project, 'target', name + '.json'), 'utf8'))
  const manifest = await artifact('manifest'), results = await artifact('run_results')
  const options = { producer: 'https://example.org/shop', jobNamespace: 'dbt/shop', datasetNamespace: 'datafusion://shop' }
  const app = await Marquez.create({ database: await PgliteDatabase.open(), strictRunEvents: true })
  try {
    // Send each batch through Marquez's own request handler in this process.
    const reader = new MarquezClient({ fetch: app.fetch })
    const publisher = new OpenLineageClient({
      transport: new HttpTransport({ url: 'http://localhost', fetch: (url, init) => app.fetch(new Request(url, init)) }),
    })
    // Recreate the events from the files to check that a replay reuses each run ID.
    for (let pass = 0; pass < 2; pass++) {
      const events = createDbtRunEvents(manifest, results, options)
      const reply = await publisher.emitBatch(events)
      assert.equal(events.length, 4)
      assert.equal(reply.summary.successful, events.length)
    }
    const report = datasetNode(options.datasetNamespace, 'datafusion.public.report')
    const { graph } = await reader.getLineage(report, { depth: 5 })
    const names = new Map(graph.map(node => [node.id, node.data.name]))
    const path = [
      'datafusion.public.checkout_orders', 'model.shop.totals',
      'datafusion.public.paid_by_shop', 'model.shop.report', 'datafusion.public.report',
    ]
    const links = graph.flatMap(node => node.outEdges.map(e => [names.get(e.origin), names.get(e.destination)]))
    assert.deepEqual(links.sort(), path.slice(1).map((name, i) => [path[i], name]).sort())
    for (const job of ['model.shop.totals', 'model.shop.report']) {
      const runs = await reader.listRuns(options.jobNamespace, job).all()
      assert.deepEqual(runs.map(run => run.state), ['COMPLETED'])
    }
    console.log('Marquez verified', path.join(' -> '))
    console.log('Two deliveries, one completed run per model.')
  } finally {
    await app.close()
  }
}

try {
  await build()
  await query()
  await trace()
} finally {
  await ctx.close()
  await rm(project, { recursive: true, force: true })
}
