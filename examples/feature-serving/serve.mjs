import assert from 'node:assert/strict'
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Table, tableFromArrays, vectorFromArray } from 'arrow-typescript'
import { createTable, openTable, s } from 'hudi-typescript'
import { arrowSchema, scanArrow } from 'hudi-typescript/arrow'
import { createMlflowModelServer, createMlflowServer, MlflowClient } from 'mlflow-typescript'
import { invokeArrow } from 'mlflow-typescript/arrow'
import { LinearRegression, NamedPredictor, saveModel } from 'sklearn-typescript'
import { DMatrix, train } from 'xgboost-typescript'

const features = ['distance', 'stops']
const signature = [
  { name: 'delivery', type: 'long' },
  { name: 'distance', type: 'double' },
  { name: 'stops', type: 'integer' },
]

async function readFeatures(snapshot, columns) {
  const batches = await Array.fromAsync(scanArrow(snapshot, { columns, batchSize: 8 }))
  return new Table(arrowSchema(snapshot, { columns }), batches)
}

async function run(root) {
  const path = join(root, 'deliveries')
  const schema = s.struct({ delivery: s.long(), distance: s.double(), stops: s.integer(), minutes: s.double() })
  const empty = await createTable(path, schema, { recordKey: 'delivery' })
  const rows = Array.from({ length: 40 }, (_, i) => {
    const distance = 1 + i % 10
    const stops = 1 + Math.floor(i / 10)
    return { delivery: 9007199254740993n + BigInt(i), distance, stops, minutes: 4 + 2 * distance + 3 * stops }
  })
  const first = await empty.append(rows)
  const [{ instant }] = await first.history()
  await first.upsert([{ ...rows[0], distance: 9, minutes: 25 }])
  const latest = await openTable(path, { schema })
  const training = await readFeatures(await latest.asOf(instant), [...features, 'minutes'])
  assert.equal(training.numRows, rows.length)
  assert.equal(training.batches.length, 5)
  assert.equal(Array.from(training.getChild('minutes')).reduce((a, b) => a + b), 900)

  const linear = new NamedPredictor(new LinearRegression(), features).fit(training, 'minutes')
  const data = DMatrix.fromArrow(training, { features, label: 'minutes' })
  const { booster } = train({ objective: 'reg:squarederror', maxDepth: 4, seed: 7 }, data, { numBoostRound: 24 })
  const modelDirectory = join(root, 'model')
  await mkdir(modelDirectory)
  await copyFile(new URL('./model.mjs', import.meta.url), join(modelDirectory, 'model.mjs'))
  await writeFile(join(modelDirectory, 'linear.json'), saveModel(linear))
  await writeFile(join(modelDirectory, 'trees.ubj'), booster.save())
  await writeFile(join(modelDirectory, 'MLmodel'), JSON.stringify({
    flavors: { typescript: { entry_point: 'model.mjs' } },
    signature: { inputs: JSON.stringify(signature) },
  }))

  const tracking = createMlflowServer({
    port: 0, databasePath: join(root, 'tracking.db'), artifactRoot: join(root, 'artifacts'),
  })
  let server
  try {
    const trackingUri = await tracking.listen()
    const client = new MlflowClient({ trackingUri })
    const experiment = await client.createExperiment('Delivery estimates')
    const logged = await client.logTypeScriptModel(experiment, {
      modelDirectory, tags: [{ key: 'hudi.instant', value: instant }],
    })
    const version = await client.registerModel(`models:/${logged.info.model_id}`, 'delivery')
    await client.setRegisteredModelAlias('delivery', 'champion', version.version)
    await rm(modelDirectory, { recursive: true })
    server = await createMlflowModelServer({
      modelUri: 'models:/delivery@champion', trackingUri, modelDownloadRoot: root, port: 0,
    })
    const address = await server.listen()
    const endpoint = new URL('/invocations', address)
    const post = body => fetch(endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    })
    const current = await readFeatures(latest, ['stops', 'minutes', 'delivery', 'distance'])
    const ids = Array.from(current.getChild('delivery'))
    const baselines = linear.predict(current)
    const estimates = booster.predict(DMatrix.fromArrow(current, { features }))
    const expected = ids.map((delivery, i) => ({ delivery, baseline: baselines[i], boosted: estimates[i] }))
    assert.equal(new Set(ids).size, rows.length)
    assert.ok(Math.abs(expected.find(row => row.delivery === rows[0].delivery).baseline - 25) < 1e-8)

    for (const format of ['stream', 'file']) {
      const result = await invokeArrow(endpoint, current, { format })
      assert.equal(result.format, format)
      assert.deepEqual(result.predictions.toArray(), expected)
    }
    const example = { delivery: 1, stops: 1, distance: 9 }
    const changed = expected.find(row => row.delivery === rows[0].delivery)
    for (const input of [
      { dataframe_records: [example] },
      { dataframe_split: { columns: Object.keys(example), data: [Object.values(example)] } },
    ]) {
      const json = await post(input)
      assert.deepEqual(await json.json(), { predictions: [{ ...changed, delivery: 1 }] })
    }
    const small = tableFromArrays({ delivery: Int32Array.of(1), stops: Int32Array.of(1), distance: [9] })
    assert.deepEqual((await invokeArrow(endpoint, small)).predictions.toArray(), [{ ...changed, delivery: 1n }])

    const missing = current.select(['delivery', 'stops'])
    await assert.rejects(invokeArrow(endpoint, missing), { status: 400, message: /distance.*missing/ })
    const incomplete = tableFromArrays({
      delivery: [1n], stops: Int32Array.of(1), distance: vectorFromArray([null], 'float64'),
    })
    await assert.rejects(invokeArrow(endpoint, incomplete), { status: 400, message: /distance/ })
    assert.equal((await post({ dataframe_records: [example, { delivery: 2, stops: 1 }] })).status, 400)
    console.log(`Trained on ${training.numRows} deliveries in ${training.batches.length} batches at Hudi instant ${instant}.`)
    console.log(`Restored delivery@champion. Delivery ${changed.delivery} now takes an estimated ${changed.baseline.toFixed(1)} minutes (linear) or ${changed.boosted.toFixed(1)} minutes (trees).`)
    console.log('Both models match direct predictions over Arrow stream, Arrow file and JSON. Missing distance returned HTTP 400.')
  } finally {
    try { await server?.close() } finally { await tracking.close() }
  }
}

const root = await mkdtemp(join(import.meta.dirname, '.delivery-'))
try { await run(root) } finally { await rm(root, { recursive: true, force: true }) }
