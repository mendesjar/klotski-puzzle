import { RANGES, type Difficulty } from './solver'

/** `blocks`: levar a peça principal à saída. `numbers`: pôr de 1 a 15 em ordem. */
export type Mode = 'blocks' | 'numbers'

/** Modo e nível num valor só, que é o que os duelos combinam entre si. */
export type Challenge = Difficulty | `numbers-${Difficulty}`

const PREFIX = 'numbers-'

export const challengeOf = (mode: Mode, difficulty: Difficulty): Challenge =>
  mode === 'numbers' ? `numbers-${difficulty}` : difficulty

export const modeOf = (challenge: Challenge): Mode => (challenge.startsWith(PREFIX) ? 'numbers' : 'blocks')

export const difficultyIn = (challenge: Challenge) => challenge.replace(PREFIX, '') as Difficulty

export const isChallenge = (value: unknown): value is Challenge =>
  typeof value === 'string' && Object.hasOwn(RANGES, value.replace(PREFIX, ''))
