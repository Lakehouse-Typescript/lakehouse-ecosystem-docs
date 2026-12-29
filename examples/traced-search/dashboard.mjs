import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import {
  createDefaultDataSourceQueryRegistry, createPrometheusQueryExecutor, loadConfig, startGrafanaServer,
} from 'grafana-typescript'

// Grafana substitutes the trace ID from a selected exemplar into the data link.
const token = '${__value.raw}'

async function traceViewer(db) {
  const server = createServer(async (request, reply) => {
    const match = /^\/trace\/([0-9a-f]{32})$/.exec(request.url)
    if (!match) return reply.writeHead(404).end()
    try {
      const { rows: spans } = await db.query(
        'SELECT span_id, span_name FROM opentelemetry_traces WHERE trace_id = ?', [match[1]],
      )
      const { rows: logs } = await db.query(
        'SELECT span_id, body FROM opentelemetry_logs WHERE trace_id = ?', [match[1]],
      )
      reply.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ spans, logs }))
    } catch {
      reply.writeHead(500).end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server
}

async function queryBoth(sources, from, to, traceUrl) {
  const bindings = sources.map(source => ({ ...source, organizationId: 1, traceUrl }))
  const registry = createDefaultDataSourceQueryRegistry()
    .register('prometheus', createPrometheusQueryExecutor({ sources: bindings }))
  const password = randomUUID()
  const config = loadConfig({
    GRAFANA_TYPESCRIPT_DATABASE_PATH: ':memory:', GRAFANA_TYPESCRIPT_ADMIN_PASSWORD: password,
  })
  config.server = { host: '127.0.0.1', port: 0 }
  const app = await startGrafanaServer(config, { dataSourceQueryRegistry: registry })
  try {
    const origin = 'http://127.0.0.1:' + app.server.address().port
    async function post(path, body) {
      const response = await fetch(origin + path, {
        method: 'POST',
        headers: {
          authorization: 'Basic ' + Buffer.from('admin:' + password).toString('base64'),
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      })
      if (!response.ok) throw new Error(await response.text())
      return response.json()
    }
    for (const source of sources) {
      await post('/api/datasources', { ...source, name: source.uid, type: 'prometheus', access: 'proxy' })
    }
    const response = await post('/api/ds/query', {
      from: String(from), to: String(to),
      queries: sources.map(({ uid }) => ({
        refId: uid, datasource: { uid, type: 'prometheus' }, intervalMs: 1000, exemplar: true,
        expr: 'search_duration_seconds_bucket{route="/similar"}',
      })),
    })
    return response.results
  } finally {
    await app.close()
  }
}

export async function inspectSearch(db, sources, expected) {
  const viewer = await traceViewer(db)
  try {
    const traceUrl = 'http://127.0.0.1:' + viewer.address().port + '/trace/' + token
    const results = await queryBoth(sources, expected.from, expected.to, traceUrl)
    for (const { uid } of sources) {
      const { frames, error } = results[uid]
      assert.ok(!error, error)
      const points = frames.filter(frame => frame.schema.meta?.custom?.resultType === 'exemplar')
      assert.equal(points.length, 1)
      const [point] = points
      const fields = point.schema.fields
      const values = Object.fromEntries(fields.map((field, i) => [field.name, point.data.values[i][0]]))
      assert.equal(values.trace_id, expected.traceId)
      assert.equal(values.span_id, expected.spanId)
      assert.equal(values.Value, expected.duration)
      assert.ok(values.Time >= expected.from && values.Time <= expected.to)
      const bucket = fields.find(field => field.name === 'Value').labels.le
      assert.ok(frames.some(frame => frame.schema.meta?.custom?.resultType === 'matrix'
        && frame.schema.fields[1].labels.le === bucket && frame.data.values[1].includes(1)))

      const link = fields.find(field => field.name === 'trace_id').config.links[0].url
      assert.equal(link, traceUrl)
      const response = await fetch(link.replace(token, values.trace_id))
      assert.equal(response.status, 200)
      const { spans, logs } = await response.json()
      assert.ok(spans.some(row => row.span_id === values.span_id && row.span_name === 'find similar items'))
      assert.ok(logs.some(row => row.span_id === values.span_id && row.body === expected.message))
      console.log(uid + ' linked the ' + bucket + 's bucket to the search span and log.')
    }
  } finally {
    await new Promise(resolve => viewer.close(resolve))
  }
}
