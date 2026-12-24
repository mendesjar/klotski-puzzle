import type { Mode } from '../game/challenge'
import type { Difficulty } from '../game/solver'

export const DIFFICULTIES: [Difficulty, string][] = [
  ['easy', 'Fácil'],
  ['medium', 'Médio'],
  ['hard', 'Difícil'],
]

export const MODES: Record<Mode, string> = { blocks: 'Blocos', numbers: 'Números' }

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** 83456 → "1:23,46" */
export function preciseTime(ms: number) {
  const hundredths = Math.floor(ms / 10)
  return `${clock(Math.floor(hundredths / 100))},${String(hundredths % 100).padStart(2, '0')}`
}

export const countMoves = (n: number) => `${n} ${n === 1 ? 'movimento' : 'movimentos'}`
