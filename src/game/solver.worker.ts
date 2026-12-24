import type { Piece } from './board'
import { difficultyIn, modeOf, type Challenge } from './challenge'
import { generateNumbers } from './numbers'
import { generate, solve } from './solver'

export type Request =
  | { type: 'generate'; challenge: Challenge; seed?: string }
  | { type: 'solve'; pieces: Piece[] }

self.onmessage = ({ data }: MessageEvent<Request & { id: number }>) => {
  self.postMessage({ id: data.id, result: data.type === 'solve' ? solve(data.pieces) : draw(data) })
}

function draw({ challenge, seed }: Extract<Request, { type: 'generate' }>) {
  const make = modeOf(challenge) === 'numbers' ? generateNumbers : generate
  return make(difficultyIn(challenge), seed)
}
