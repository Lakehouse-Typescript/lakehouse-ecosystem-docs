import assert from 'node:assert/strict'
import { join } from 'node:path'
import { deserialize, serialize } from 'node:v8'
import { collectSink, StreamExecutionEnvironment, TableEnvironment } from 'flink-typescript'
import { fromFlinkChangelog, Pipeline } from 'lakeflow-typescript'
import { RocksDB, WriteBatch } from 'rocksdb-typescript'

// The second charge on order 1 changes the existing order's total.
async function publish(log) {
  const env = new StreamExecutionEnvironment()
  const charges = TableEnvironment.create(env).fromDataStream(env.fromElements(
    { order_id: 1n, shop: 'Oslo', cents: 900, paid: true },
    { order_id: 1n, shop: 'Oslo', cents: 300, paid: true },
    { order_id: 2n, shop: 'Lima', cents: 2100, paid: true },
    { order_id: 3n, shop: 'Lima', cents: 9000, paid: false },
    { order_id: 9007199254740993n, shop: 'Oslo', cents: 1800, paid: true },
  ))
  const totals = charges.aggregate({
    groupBy: ['order_id', 'shop', 'paid'],
    aggregates: [{ function: 'sum', column: 'cents', as: 'cents' }],
  })
  const sink = totals.toChangelogStream().sinkTo(collectSink())
  const changes = sink.valueFrom(await env.execute('checkout')).map(({ value }) => value)
  assert.deepEqual(changes.slice(0, 3).map(c => c.kind), ['insert', 'update-before', 'update-after'])

  // This bounded log becomes readable in one write. The update spans pages.
  const db = RocksDB.open(log, { errorIfExists: true })
  try {
    const writes = new WriteBatch()
    for (let i = 0; i < changes.length; i += 2) {
      writes.put('page:' + i, serialize({ offset: BigInt(i), changes: changes.slice(i, i + 2) }))
    }
    db.write(writes.put('end', String(changes.length)), { sync: true })
  } finally {
    db.close()
  }
}

export async function checkoutOrders(project) {
  const log = join(project, 'charges')
  const checkpoint = join(project, 'orders.sqlite')
  await publish(log)

  async function resume() {
    const db = RocksDB.open(log, { readOnly: true })
    try {
      const end = BigInt(db.getText('end'))
      const source = fromFlinkChangelog({
        id: 'checkout',
        keys: ['order_id'],
        read(offset) {
          if (offset === end) return { offset, changes: [] }
          const page = deserialize(db.get('page:' + offset))
          return { ...page, hasMore: offset + BigInt(page.changes.length) < end }
        },
      })
      const pipeline = new Pipeline('checkout', { checkpoint })
      const orders = pipeline.incrementalView('orders', source)
      const update = await pipeline.run()
      return { update, rows: pipeline.read(orders) }
    } finally {
      db.close()
    }
  }

  let page
  do {
    page = await resume()
  } while (page.update.hasMore)
  const replay = await resume()
  assert.equal(replay.update.metrics[0].written, 0)
  assert.deepEqual(replay.rows, page.rows)
  assert.equal(page.rows.length, 4)
  assert.equal(page.rows.find(row => row.order_id === 1n).cents, 1200)
  console.log('Four orders restored from the Flink changelog. An idle restart wrote zero groups.')
  return page.rows
}
