import type { Piece } from './board'
import { difficultyIn, modeOf, type Challenge } from './challenge'
import { EXIT, type Goal } from './goal'
import { generateNumbers, solveNumbers } from './numbers'
import { generate, solve } from './solver'

export type Request =
  | { type: 'generate'; challenge: Challenge; seed?: string }
  | { type: 'solve'; pieces: Piece[]; goal?: Goal }

self.onmessage = ({ data }: MessageEvent<Request & { id: number }>) => {
  self.postMessage({ id: data.id, result: data.type === 'solve' ? hint(data.pieces, data.goal) : draw(data) })
}

const hint = (pieces: Piece[], goal: Goal = EXIT) =>
  'numbers' in goal ? solveNumbers(pieces, goal.numbers) : solve(pieces, goal)

function draw({ challenge, seed }: Extract<Request, { type: 'generate' }>) {
  const make = modeOf(challenge) === 'numbers' ? generateNumbers : generate
  return make(difficultyIn(challenge), seed)
}
