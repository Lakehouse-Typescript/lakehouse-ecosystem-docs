import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import np from 'numpy-typescript'
import { openDatabase } from 'qdrant-typescript'
import { spatial } from 'scipy-typescript'
import { catalog } from './catalog.mjs'
import { project } from './vectors.mjs'
import { observeSearch } from './observe.mjs'

async function run(root) {
  const { ids, vectors, payloads } = await catalog()
  const path = join(root, 'catalog')
  const writer = openDatabase({ path })
  try {
    writer.createCollection('gear', { vectors: { size: 3, distance: 'Euclid' } })
    writer.upsertMatrix('gear', { ids, vectors, payloads })
  } finally {
    writer.close()
  }

  const preferences = np.asarray([[8, 5, 7, 9], [9, 9, 2, 4]], 'float32')
  const queries = project(preferences)
  const { indices, distances } = spatial.distance.cdist_topk(queries, vectors, 3, 'euclidean')
  const expected = indices.map((row, q) => row.map((i, rank) => ({
    id: ids[i], name: payloads[i].name, distance: distances[q][rank],
  })))
  assert.deepEqual(expected.map(row => row[0].name), ['Trail jacket', 'Parka'])

  const reader = openDatabase({ path })
  try {
    await observeSearch(root, () => {
      const results = reader.queryMatrix('gear', { vectors: queries, limit: 3, with_payload: ['name'] })
      assert.equal(results.length, expected.length)
      return results.map(({ points }, index) => {
        assert.deepEqual(points.map(p => p.id), expected[index].map(p => p.id))
        for (const [i, point] of points.entries()) {
          const match = expected[index][i]
          assert.deepEqual(point.payload, { name: match.name })
          assert.ok(Math.abs(point.score - match.distance) < 1e-5)
        }
        return points[0].payload.name
      })
    })
  } finally {
    reader.close()
  }
}

const root = await mkdtemp(join(tmpdir(), 'traced-search-'))
try { await run(root) } finally { await rm(root, { recursive: true, force: true }) }
