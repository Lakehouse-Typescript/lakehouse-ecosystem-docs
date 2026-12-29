import assert from 'node:assert/strict'
import np from 'numpy-typescript'
import { DataFrame } from 'pandas-typescript'
import { init } from 'ray-typescript'
import { fromNumpy } from 'ray-typescript/data'
import { project } from './vectors.mjs'

const products = [
  ['Shell', 10, 2, 5, 4],
  ['Down jacket', 4, 10, 2, 2],
  ['Softshell', 7, 5, 8, 8],
  ['Raincoat', 10, 3, 2, 3],
  ['Windbreaker', 5, 2, 6, 6],
  ['Fleece', 1, 8, 8, 6],
  ['Sport vest', 3, 4, 9, 10],
  ['Parka', 9, 9, 3, 2],
  ['Trail jacket', 8, 4, 8, 9],
  ['Wool layer', 2, 7, 7, 8],
  ['Anorak', 7, 6, 4, 5],
].map(([name, waterproof, insulation, breathability, stretch], i) =>
  ({ id: i + 1, name, waterproof, insulation, breathability, stretch }))

export async function catalog() {
  const frame = new DataFrame(products)
  const columns = ['stretch', 'breathability', 'insulation', 'waterproof']
  const packed = frame.toMatrixView(columns, { dtype: 'float32' })
  // The worker needs the opposite feature order. Keep a negative-stride view.
  const inputs = np.fromView(packed).slice(':', '::-1')
  const ray = await init({ numCpus: 2, modules: { vectors: new URL('./vectors.mjs', import.meta.url) } })
  try {
    const tasks = fromNumpy(ray, inputs, { parallelism: 2 }).mapBatches('vectors', 'encode', 3)
    const blocks = []
    for await (const packet of tasks.iterNumpyBatches(4)) blocks.push(np.fromView(packet))
    assert.deepEqual(blocks.map(block => block.shape[0]), [4, 4, 3])
    const vectors = np.concatenate(blocks)
    assert.deepEqual(np.packView(vectors).data, project(inputs).data)
    const ids = products.map(product => product.id)
    const scores = DataFrame.fromMatrixView(vectors, ['weather', 'warmth', 'mobility'], { index: ids })
    const payloads = scores.toRecords().map((scores, i) => ({ name: products[i].name, ...scores }))
    return { vectors, ids, payloads }
  } finally {
    await ray.close()
  }
}
