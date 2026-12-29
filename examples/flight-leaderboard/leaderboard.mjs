import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readAvro, writeAvroStream } from 'avro-type'
import { writeParquet } from 'parquet-typescript'
import { SessionContext } from 'datafusion-typescript'
import { FlightClient, FlightServer, FlightSqlClient, flightSqlQueryService } from 'arrow-flight'
import { StreamExecutionEnvironment, TableEnvironment } from 'flink-typescript'
import { RocksDB } from 'rocksdb-typescript'

const orders = [
  { seq: 1, shop: 'Oslo', cents: 1200, paid: true },
  { seq: 2, shop: 'Lima', cents: 1100, paid: true },
  { seq: 3, shop: 'Kyoto', cents: 1100, paid: true },
  { seq: 4, shop: 'Berlin', cents: 9900, paid: false },
  { seq: 5, shop: 'Paris', cents: 1450, paid: true },
]
const fields = [
  { name: 'seq', type: 'int' },
  { name: 'shop', type: 'string' },
  { name: 'cents', type: 'int' },
  { name: 'paid', type: 'boolean' },
]

async function writeOrders(file) {
  const schema = { type: 'record', name: 'Order', fields }
  const chunks = []
  for await (const chunk of writeAvroStream(schema, orders)) {
    chunks.push(structuredClone(chunk, { transfer: [chunk.buffer] }))
  }
  const { records } = readAvro(Buffer.concat(chunks))
  const columns = fields.map(field => ({ ...field, required: true }))
  await writeFile(file, writeParquet(columns, [...records]))
}

function leaderboard(view) {
  return [...view.iterator({ prefix: 'rank/' })]
    .map(([, bytes]) => JSON.parse(bytes.toString()))
    .sort((a, b) => a.place - b.place || a.shop.localeCompare(b.shop))
    .map(({ place, shop, cents }) => `${place}. ${shop} ${cents}`)
}

const statement = 'SELECT shop, cents FROM orders WHERE paid ORDER BY seq'
const dir = await mkdtemp(join(tmpdir(), 'flight-leaderboard-'))
const ctx = new SessionContext({ settings: { 'execution.batch_size': 2 } })
const db = RocksDB.open()
let server, flight, tied
try {
  const file = join(dir, 'orders.parquet')
  await writeOrders(file)
  await ctx.registerParquet('orders', file)
  server = new FlightServer(flightSqlQueryService(new Map([[statement, ctx.sql(statement)]])))
  const port = await server.start('127.0.0.1:0')
  flight = new FlightClient(`127.0.0.1:${port}`)
  const sql = new FlightSqlClient(flight)

  const env = new StreamExecutionEnvironment()
  const tables = TableEnvironment.create(env)
  let batches = 0
  const source = env.fromAsyncIterable(async function* ({ signal }) {
    for await (const batch of sql.query(statement, undefined, { signal })) {
      batches++
      for (let i = 0; i < batch.numRows; i++) yield batch.get(i)
    }
  })
  tables.createTemporaryView('Sales', source, { columns: ['shop', 'cents'] })
  const top = tables.sqlQuery(`
    SELECT shop, cents, RANK() OVER (ORDER BY cents DESC) AS place
    FROM Sales QUALIFY place <= 2
  `)
  top.toChangelogStream().forEach(({ kind, row }) => {
    const key = 'rank/' + row.shop
    if (kind === 'delete' || kind === 'update-before') db.delete(key)
    else db.put(key, JSON.stringify(row))
    // Keep the earlier standings while the next sale changes both places.
    if (!tied && kind === 'insert' && row.shop === 'Kyoto') tied = db.snapshot()
  })
  await env.execute()
  assert.ok(batches >= 2)
  const before = leaderboard(tied), after = leaderboard(db)
  assert.deepEqual(before, ['1. Oslo 1200', '2. Kyoto 1100', '2. Lima 1100'])
  assert.deepEqual(after, ['1. Paris 1450', '2. Oslo 1200'])
  console.log('Tied standings (cents)', before.join(' | '))
  console.log('Live standings (cents)', after.join(' | '))
} finally {
  tied?.close()
  db.close()
  flight?.close()
  await server?.close()
  await ctx.close()
  await rm(dir, { recursive: true, force: true })
}
