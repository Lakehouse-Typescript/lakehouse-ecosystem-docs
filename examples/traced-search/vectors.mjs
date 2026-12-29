import np from 'numpy-typescript'
import { torch } from 'pytorch-typescript'

// Three fixed scores for weather protection, warmth and mobility.
const weights = torch.tensor([
  [0.9, 0.1, 0.0],
  [0.1, 0.8, 0.0],
  [0.0, 0.1, 0.4],
  [0.0, 0.0, 0.6],
])

export function project(matrix) {
  return torch.fromView(matrix).matmul(weights)
}

// Ray calls this function on a worker with a bounded group of typed rows.
export function encode(rows) {
  const output = project(np.stack(rows))
  const data = output.data
  const width = output.shape[1]
  return rows.map((_, i) => data.subarray(i * width, (i + 1) * width))
}
