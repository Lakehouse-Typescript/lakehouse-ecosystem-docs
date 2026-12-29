import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tableFromArrays } from 'arrow-typescript'
import { loadNamedPredictor } from 'sklearn-typescript'
import { Booster, DMatrix } from 'xgboost-typescript'

function invalid(message) {
  throw Object.assign(new Error(message), { statusCode: 400 })
}

function records(input, format) {
  if (format === 'dataframe_split' || format === 'csv') {
    const [names, rows] = format === 'csv' ? [input[0], input.slice(1)] : [input.columns, input.data]
    return rows.map(row => Object.fromEntries(names.map((key, i) => [key, row[i]])))
  }
  if (Array.isArray(input)) return input
  if (format === 'inputs' && Array.isArray(input.delivery)) {
    return input.delivery.map((delivery, i) => ({ delivery, distance: input.distance[i], stops: input.stops[i] }))
  }
  return [input]
}

export async function loadModel({ modelDirectory }) {
  const linear = loadNamedPredictor(await readFile(join(modelDirectory, 'linear.json'), 'utf8'))
  const trees = Booster.load(await readFile(join(modelDirectory, 'trees.ubj')))

  return (input, context) => {
    const arrow = context.inputFormat === 'arrow'
    if (!arrow) input = records(input, context.inputFormat)
    const ids = arrow ? input.getChild('delivery') : null
    if (arrow ? input.numRows === 0 : input.length === 0) invalid('Supply at least one delivery.')
    for (const name of ['delivery', ...linear.featureNamesIn_]) {
      if (arrow ? input.getChild(name).nullCount > 0 : input.some(row => row[name] == null)) {
        invalid(`Every delivery needs a value for ${name}.`)
      }
    }
    const matrix = arrow
      ? DMatrix.fromArrow(input, { features: trees.featureNames })
      : new DMatrix(input, { featureNames: trees.featureNames })
    const baseline = linear.predict(input)
    const boosted = trees.predict(matrix)
    if (arrow) {
      return tableFromArrays({
        delivery: BigInt64Array.from(ids, BigInt),
        baseline: Float64Array.from(baseline),
        boosted,
      })
    }
    return baseline.map((value, i) => ({ delivery: input[i].delivery, baseline: value, boosted: boosted[i] }))
  }
}
