import assert from 'node:assert/strict'
import { join } from 'node:path'
import { createTelemetry, httpSink, startCollector } from 'opentelemetry-typescript'
import {
  closeHttpServer, createPrometheusHttpServer, listen, OtlpMetricsReceiver,
  parsePrometheusConfig, PromQLQueryEngine, ScrapeManager, TimeSeriesDatabase,
} from 'prometheus-ts'
import { Greptime } from 'greptime-db'
import { startServer } from 'greptime-db/server'
import { inspectSearch } from './dashboard.mjs'

async function measure(collector, search) {
  const sdk = createTelemetry({ serviceName: 'catalog', endpoint: collector.url, env: {} })
  const latency = sdk.createExemplarHistogram('search.duration.seconds', {
    unit: 's', boundaries: [0.01, 0.1, 1, 5],
  })
  try {
    return await sdk.withSpan('find similar items', async span => {
      const start = performance.now()
      const ids = await search()
      const duration = (performance.now() - start) / 1000
      const message = 'Nearest items: ' + ids.join(', ')
      span.setAttribute('result.count', ids.length)
      latency.record(duration, { route: '/similar' })
      sdk.logger.emit({ body: message })
      return { ...span.spanContext(), duration, message }
    })
  } finally {
    await sdk.shutdown()
  }
}

export async function observeSearch(root, search) {
  const cleanup = []
  try {
    const db = await TimeSeriesDatabase.open({ directory: join(root, 'prom'), maxExemplars: 100 })
    cleanup.push(() => db.close())
    const config = parsePrometheusConfig({})
    const prom = createPrometheusHttpServer({
      database: db, config, scrapeManager: new ScrapeManager(config, db),
      queryEngine: new PromQLQueryEngine(db), enableExemplarStorage: true,
      enableOtlpReceiver: true, otlpReceiver: new OtlpMetricsReceiver(db),
    })
    await listen(prom, { host: '127.0.0.1', port: 0 })
    cleanup.push(() => closeHttpServer(prom))
    const prometheus = 'http://127.0.0.1:' + prom.address().port

    const greptime = await Greptime.open(join(root, 'greptime'))
    cleanup.push(() => greptime.close())
    const server = await startServer(greptime, { httpPort: 0 })
    cleanup.push(() => server.close())
    const origin = 'http://127.0.0.1:' + server.http.port
    const metrics = httpSink({ endpoint: prometheus + '/api/v1/otlp', encoding: 'json' })
    const allSignals = httpSink({
      endpoint: origin + '/v1/otlp', encoding: 'protobuf',
      headers: { 'X-Greptime-Pipeline-Name': 'greptime_trace_v2' },
    })
    const collector = await startCollector({
      port: 0,
      async sink(batch) {
        if (batch.signal === 'metrics') assert.equal((await metrics(batch)).rejected, 0)
        return allSignals(batch)
      },
    })
    cleanup.push(() => collector.close())
    const from = Date.now() - 1000
    const result = await measure(collector, search)
    for (const signal of Object.values(collector.stats())) {
      assert.ok(signal.accepted > 0)
      assert.equal(signal.failures + signal.rejected, 0)
    }
    console.log(result.message)
    await inspectSearch(greptime, [
      { uid: 'prometheus', url: prometheus },
      { uid: 'greptime', url: origin + '/v1/prometheus' },
    ], { ...result, from, to: Date.now() + 1500 })
  } finally {
    const errors = []
    for (const close of cleanup.reverse()) {
      try { await close() } catch (error) { errors.push(error) }
    }
    if (errors.length) throw new AggregateError(errors, 'Closing local services')
  }
}
