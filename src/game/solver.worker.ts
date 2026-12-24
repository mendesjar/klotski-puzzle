import type { Piece } from './board'
import { generate, solve, type Difficulty } from './solver'

export type Request =
  | { type: 'generate'; difficulty: Difficulty }
  | { type: 'solve'; pieces: Piece[] }

self.onmessage = ({ data }: MessageEvent<Request & { id: number }>) => {
  const result = data.type === 'generate' ? generate(data.difficulty) : solve(data.pieces)
  self.postMessage({ id: data.id, result })
}
