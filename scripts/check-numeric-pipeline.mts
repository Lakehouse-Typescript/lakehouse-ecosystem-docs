import assert from 'node:assert/strict';
import { Matrix } from 'sympy-typescript';
import np from 'numpy-typescript';
import { asMatrix, asVector, linalg } from 'scipy-typescript';
import { tensor } from 'pytorch-typescript';
import { DataFrame } from 'pandas-typescript';
import { KNeighborsRegressor } from 'sklearn-typescript';

// Two bundles cost 11 and 13. Reverse the equation order with a strided view.
const bundles = new Matrix([['k', 1], [1, 'k']]).evalf({ k: 2 });
const reversed = np.array(bundles).slice('::-1', ':');
const totals = tensor([13, 11]);
const prices: number[] = linalg.solve(asMatrix(reversed), asVector(totals));
assert.deepEqual(prices, [3, 5]);

// Compare the linear price with interpolation between the two observations.
const frame = DataFrame.fromRows(asMatrix(reversed), ['tea', 'coffee']);
const features = frame.values.map(row => row.map(Number));
const model = new KNeighborsRegressor({ nNeighbors: 2, weights: 'distance' })
  .fit(features, asVector(totals));
const midpoint = [1.5, 1.5];
const expected = prices.reduce((sum, price, i) => sum + price * midpoint[i]!, 0);
assert.equal(expected, 12);
assert.deepEqual(model.predict([...features, midpoint]), [13, 11, expected]);
console.log('PASS symbolic matrices, strided arrays, tensors, data frames and regression');
