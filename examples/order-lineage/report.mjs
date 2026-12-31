import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { FlightClient, FlightServer, FlightSqlClient, flightSqlQueryService } from 'arrow-flight'
import { SessionContext } from 'datafusion-typescript'
import { DbtRunner } from 'dbt-typescript'
import { withDataFusion } from 'dbt-typescript/adapter/datafusion'
import { checkoutOrders } from './orders.mjs'
import { writeParquet } from 'parquet-typescript'

const project = process.argv[2]
assert.ok(project, 'Run node models.mjs to create a temporary project')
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

try {
  await build()
  await query()
} finally {
  await ctx.close()
}
