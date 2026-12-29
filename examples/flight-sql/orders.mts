import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { FlightClient, FlightServer, FlightSqlClient, flightDataToIpcStream, flightSqlQueryService } from 'arrow-flight'
import { SessionContext } from 'datafusion-typescript'
import { writeParquet } from 'parquet-typescript'

const report = 'SELECT order_id, cents, note FROM orders WHERE paid ORDER BY order_id'
const expected = [
  { order_id: 1n, cents: 1300, note: null },
  { order_id: 9007199254740993n, cents: 4200, note: 'café' },
]

async function writeOrders(file: string) {
  await writeFile(file, writeParquet([
    { name: 'order_id', type: 'long', required: true },
    { name: 'cents', type: 'int', required: true },
    { name: 'note', type: 'string' },
    { name: 'paid', type: 'boolean', required: true },
  ], [
    { order_id: 9007199254740993n, cents: 4200, note: 'café', paid: true },
    { order_id: 2n, cents: 2500, note: 'draft', paid: false },
    { order_id: 1n, cents: 1300, note: null, paid: true },
  ]))
}

async function serve(file: string) {
  // One row per batch makes the stream visible even for this small report.
  const producer = new SessionContext({ settings: { 'execution.batch_size': 1 } })
  let server: FlightServer | undefined
  try {
    await producer.registerParquet('orders', file)
    const service = flightSqlQueryService(new Map([[report, producer.sql(report)]]))
    server = new FlightServer(service)
    const port = await server.start('127.0.0.1:0')
    await readReport(`127.0.0.1:${port}`)
  } finally {
    await server?.close()
    await producer.close()
  }
}

async function readReport(address: string) {
  const flight = new FlightClient(address)
  const consumer = new SessionContext()
  try {
    const sql = new FlightSqlClient(flight)
    let batches = 0
    for await (const batch of sql.query(report)) {
      assert.deepEqual(batch.toArray(), [expected[batches]])
      batches++
    }
    assert.equal(batches, expected.length)
    console.log(`Flight SQL returned ${batches} Arrow batches`)

    // A second execution issues a fresh ticket for the DataFusion reader.
    const info = await sql.execute(report)
    assert.equal(info.endpoint.length, 1)
    const ticket = info.endpoint[0]?.ticket
    assert.ok(ticket)
    const copy = await consumer.fromArrow(flightDataToIpcStream(flight.doGet(ticket)))
    const rows = await copy.toRows({ integers: 'bigint' })
    assert.deepEqual(rows, expected)
    for (const row of rows) console.log(`${row.order_id} | ${row.cents} | ${row.note}`)

    if (process.env.FLIGHT_PYTHON) {
      const client = join(import.meta.dirname, 'client.py')
      const { stdout } = await promisify(execFile)(process.env.FLIGHT_PYTHON,
        [client, `grpc://${address}`, report], { timeout: 30_000 })
      process.stdout.write(stdout)
    }
  } finally {
    flight.close()
    await consumer.close()
  }
}

const work = await mkdtemp(join(tmpdir(), 'flight-orders-'))
try {
  const file = join(work, 'orders.parquet')
  await writeOrders(file)
  await serve(file)
} finally {
  await rm(work, { recursive: true, force: true })
}
