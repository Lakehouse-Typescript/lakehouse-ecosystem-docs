import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Marquez, MarquezClient, datasetNode } from 'marquez-typescript'
import { PgliteDatabase } from 'marquez-typescript/pglite'
import { HttpTransport, OpenLineageClient } from 'openlineage'
import { createDbtRunEvents } from 'openlineage/dbt'

async function trace(project) {
  const artifact = async name => JSON.parse(await readFile(join(project, 'target', name + '.json'), 'utf8'))
  const manifest = await artifact('manifest'), results = await artifact('run_results')
  const options = { producer: 'https://example.org/shop', jobNamespace: 'dbt/shop', datasetNamespace: 'datafusion://shop' }
  // Only two models are traced. Keep the embedded PostgreSQL working set small.
  const database = await PgliteDatabase.open('memory://', {
    initialMemory: 128 * 1024 * 1024,
    postgresqlconf: ["shared_buffers = '8MB'", "work_mem = '1MB'"],
  })
  const app = await Marquez.create({ database, strictRunEvents: true })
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

const project = process.argv[2]
assert.ok(project, 'Run node models.mjs to create a temporary project')
await trace(project)
