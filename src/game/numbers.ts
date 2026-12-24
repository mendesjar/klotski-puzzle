import { COLS, isSolved, type Piece } from './board'
import { randomIntFrom, type Difficulty, type Stage } from './solver'

/** Quantas vezes a casa vazia anda ao embaralhar. */
const SHUFFLES: Record<Difficulty, number> = { easy: 24, medium: 70, hard: 500 }

/** Os números ocupam as quatro primeiras linhas. */
const CELLS = COLS * 4

/** Duas peças presas fecham a última linha, como no console de verdade. */
const BASE: Piece[] = [0, 2].map((x) => ({ id: `base${x}`, kind: 'domino', x, y: 4, w: 2, h: 1, fixed: true }))

/**
 * Embaralha a partir das peças em ordem, com movimentos válidos, então toda fase
 * tem solução. Com `seed`, o resultado é sempre o mesmo.
 */
export function generateNumbers(difficulty: Difficulty, seed?: string): Stage {
  const randomInt = randomIntFrom(seed)
  /** Número em cada casa; 0 é a vazia. */
  const grid = Array.from({ length: CELLS }, (_, cell) => (cell + 1) % CELLS)
  let empty = CELLS - 1
  let previous = -1
  let pieces: Piece[]
  do {
    for (let i = 0; i < SHUFFLES[difficulty]; i++) {
      const col = empty % COLS
      const options = [
        ...(col > 0 ? [empty - 1] : []),
        ...(col < COLS - 1 ? [empty + 1] : []),
        ...(empty >= COLS ? [empty - COLS] : []),
        ...(empty < CELLS - COLS ? [empty + COLS] : []),
      ].filter((cell) => cell !== previous)
      const next = options[randomInt(options.length)]
      grid[empty] = grid[next]
      grid[next] = 0
      previous = empty
      empty = next
    }
    pieces = grid.flatMap((n, cell) =>
      n ? [{ id: `n${n}`, kind: 'domino', number: n, x: cell % COLS, y: Math.floor(cell / COLS), w: 1, h: 1 }] : [],
    )
  } while (isSolved(pieces))
  return { pieces: [...pieces, ...BASE], minMoves: null }
}
