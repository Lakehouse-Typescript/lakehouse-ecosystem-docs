import assert from 'node:assert/strict'
import { DataFrame } from 'pandas-typescript'
import np from 'numpy-typescript'
import { torch } from 'pytorch-typescript'
import { init } from 'ray-typescript'
import { fromNumpy } from 'ray-typescript/data'
import { openDatabase } from 'qdrant-typescript'
import { spatial } from 'scipy-typescript'

const ray = await init({ numCpus: 2 })
const db = openDatabase()
let layouts = 0
let neighbors = 0

async function check(Type, rows, width, rowStep, colStep) {
  const columns = Array.from({ length: width }, (_, j) => 'f' + j)
  const ids = Array.from({ length: rows }, (_, i) => i + 1)
  const rowEnd = (rows - 1) * rowStep
  const colEnd = (width - 1) * colStep
  const offset = 2 - Math.min(0, rowEnd) - Math.min(0, colEnd)
  const length = Math.abs(rowEnd) + Math.abs(colEnd) + 5
  const storage = Type.from({ length: length + 9 }, (_, i) => ((i * i + 31 * i + 41) % 503) / 8)
  const original = storage.slice()
  const data = storage.subarray(4, length + 4)
  const view = { data, shape: [rows, width], offset, strides: [rowStep, colStep] }
  const expected = ids.map((_, i) => columns.map((_, j) => data[offset + i * rowStep + j * colStep]))
  const array = np.fromView(view)
  const tensor = torch.fromView(view)
  assert.deepEqual(np.packView(array).data, Type.from(expected.flat()))
  assert.deepEqual(Array.from(tensor.data), expected.flat())
  for (const values of [array, tensor]) {
    const frame = DataFrame.fromMatrixView(values, columns)
    const dtype = Type === Float32Array ? 'float32' : 'float64'
    assert.deepEqual(frame.toMatrixView(columns, { dtype }).data, Type.from(expected.flat()))
  }

  const received = []
  const dataset = fromNumpy(ray, view, { parallelism: 3 })
  for await (const batch of dataset.iterNumpyBatches(4)) {
    assert.equal(batch.shape[1], width)
    assert.ok(batch.data instanceof Type)
    received.push(...batch.data)
  }
  assert.deepEqual(received, expected.flat())

  const key = 'layout_' + layouts
  db.createCollection(key, { vectors: { size: width, distance: 'Euclid' } })
  db.upsertMatrix(key, { ids, vectors: view })
  const limit = Math.min(rows, 4)
  const nearest = spatial.distance.cdist_topk(tensor, array, limit, 'euclidean')
  const results = db.queryMatrix(key, { vectors: view, limit })
  assert.equal(results.length, rows)
  for (const [i, { points }] of results.entries()) {
    const ranked = expected.map((row, index) => ({
      index, distance: Math.hypot(...row.map((x, j) => x - expected[i][j])),
    })).sort((a, b) => a.distance - b.distance || a.index - b.index).slice(0, limit)
    assert.deepEqual(nearest.indices[i], ranked.map(match => match.index))
    assert.deepEqual(points.map(p => p.id), ranked.map(match => ids[match.index]))
    for (const [j, match] of ranked.entries()) {
      assert.ok(Math.abs(match.distance - nearest.distances[i][j]) < 1e-10)
      assert.ok(Math.abs(match.distance - points[j].score) < 1e-5)
      neighbors++
    }
  }
  assert.deepEqual(storage, original)
  layouts++
}

try {
  for (const Type of [Float32Array, Float64Array]) {
    for (const [rows, width] of [[1, 5], [9, 1], [11, 4], [13, 7]]) {
      for (const [r, c] of [[width, 1], [1, rows], [width + 3, -1], [-width * 2, 2],
        [-1, -rows], [0, 1], [1, 0], [0, 0]]) {
        await check(Type, rows, width, r, c)
      }
    }
  }
  console.log('Checked ' + layouts + ' matrix layouts and ' + neighbors + ' nearest neighbors across six packages.')
} finally {
  db.close()
  await ray.close()
}
