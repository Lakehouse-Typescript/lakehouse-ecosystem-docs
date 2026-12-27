import assert from 'node:assert/strict';
import { tableFromArrays } from 'arrow-typescript';
import { DataType, Field, RecordBatch, Schema, Vector } from 'datafusion-typescript';
import { KllDoublesSketch } from 'datasketches';
import { DMatrix, train, type ArrowTableInput } from 'xgboost-typescript';

const features = { count: [1, 2, 3, 4], cost: [2.5, null, 7.5, 10] };
const left = tableFromArrays({ count: [1, 2], cost: [2.5, null] });
const right = tableFromArrays({ count: [3, 4], cost: [7.5, 10] });
const arrow = left.concat(right);
const schema = new Schema([
  new Field('cost', DataType.Float64, true),
  new Field('count', DataType.Decimal128(8, 2), false),
]);
const batch = new RecordBatch(schema, [
  Vector.from(DataType.Float64, [0, ...features.cost]),
  Vector.from(DataType.Decimal128(8, 2), [0, 100, 200, 300, 400]),
]).checked().slice(1).project([1, 0]);

const inputs: ArrowTableInput[] = [arrow, batch];
const label = [10, 10, 20, 20];
const baseline = new DMatrix({ columns: features }, { label });
const options = { maxDepth: 1, minChildWeight: 0 };
const fit = (data: DMatrix) => train(options, data, { numBoostRound: 3 }).booster;
const model = fit(baseline);
const expected = model.predict(baseline);
for (const input of inputs) {
  const matrix = new DMatrix(input, { label });
  assert.equal(matrix.numPresent, 7);
  assert.deepEqual(matrix.featureNames, ['count', 'cost']);
  assert.deepEqual(fit(matrix).predict(baseline), expected);
  const predictions = model.predict(input);
  assert.deepEqual(predictions, expected);
  const sketch = new KllDoublesSketch();
  for (const prediction of predictions) sketch.update(prediction);
  const sorted = [...expected].sort((a, b) => a - b);
  assert.deepEqual(sketch.getQuantiles(Float64Array.of(1, 0, 0.5)), [sorted[3], sorted[0], sorted[1]]);
}
console.log('PASS Arrow chunks and projected DataFusion batches agree on XGBoost training and prediction quantiles');
