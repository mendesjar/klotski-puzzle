import { COLS, isSolved, type Piece } from './board'
import { meets } from './goal'
import { randomIntFrom, type Difficulty, type Hint, type Stage } from './solver'

/** Quantas vezes a casa vazia anda ao embaralhar. */
const SHUFFLES: Record<Difficulty, number> = { easy: 24, medium: 70, hard: 500 }

/** Os números ocupam as quatro primeiras linhas. */
const CELLS = COLS * 4

/** Duas peças presas fecham a última linha, como no console de verdade. */
const BASE: Piece[] = [0, 2].map((x) => ({ id: `base${x}`, kind: 'domino', x, y: 4, w: 2, h: 1, fixed: true }))

/** Casas vizinhas, só entre as dos números. */
function around(cell: number) {
  const col = cell % COLS
  return [
    ...(col > 0 ? [cell - 1] : []),
    ...(col < COLS - 1 ? [cell + 1] : []),
    ...(cell >= COLS ? [cell - COLS] : []),
    ...(cell < CELLS - COLS ? [cell + COLS] : []),
  ]
}

/** `numbers` traz o número em cada casa, com 0 na vazia. */
export const numberPieces = (numbers: number[]): Piece[] => [
  ...numbers.flatMap((n, cell): Piece[] =>
    n ? [{ id: `n${n}`, kind: 'domino', number: n, x: cell % COLS, y: Math.floor(cell / COLS), w: 1, h: 1 }] : [],
  ),
  ...BASE,
]

/** Além disso, a busca demoraria demais. */
const MAX_STATES = 60_000

const toPoint = (cell: number) => ({ x: cell % COLS, y: Math.floor(cell / COLS) })

/** Busca A*: a distância de cada número até a sua casa diz por onde vale a pena seguir. */
function searchNumbers(pieces: Piece[], targets: Map<number, number>, locked: number[] = []): Hint | null {
  // Só importam os números do objetivo; os outros são todos iguais (-1).
  const start = Array<number>(CELLS).fill(0)
  for (const { number, x, y } of pieces) if (number) start[y * COLS + x] = targets.has(number) ? number : -1
  const missing = (grid: number[]) =>
    grid.reduce((sum, n, cell) => {
      if (n <= 0) return sum
      const [a, b] = [toPoint(cell), toPoint(targets.get(n)!)]
      return sum + Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
    }, 0)
  const empty = start.indexOf(0)
  const seen = new Map([[start.join(), 0]])
  /** Estados à espera, pelo total de movimentos que prometem. */
  const waiting: { grid: number[]; empty: number; first: number; depth: number }[][] = []
  const add = (state: (typeof waiting)[number][number]) =>
    (waiting[state.depth + missing(state.grid)] ??= []).push(state)
  add({ grid: start, empty, first: -1, depth: 0 })
  for (let total = 0; total < waiting.length; total++) {
    for (let state; (state = waiting[total]?.pop()); ) {
      if (missing(state.grid) === 0)
        return state.depth ? { from: toPoint(state.first), to: toPoint(empty), remaining: state.depth } : null
      for (const cell of around(state.empty)) {
        if (locked.includes(cell)) continue
        const grid = [...state.grid]
        grid[state.empty] = grid[cell]
        grid[cell] = 0
        const key = grid.join()
        const depth = state.depth + 1
        if ((seen.get(key) ?? Infinity) <= depth) continue
        if (seen.size >= MAX_STATES) return null
        seen.set(key, depth)
        add({ grid, empty: cell, first: state.depth ? state.first : cell, depth })
      }
    }
  }
  return null
}

/** Ordem em que se resolve à mão: linha por linha e, nas duas últimas, coluna por coluna. */
const STAGES = [[1, 2], [3, 4], [5, 6], [7, 8], [9, 13], [10, 14], [11, 12, 15]]

/** Próximo toque para cada número de `targets` chegar à sua casa, ou `null` se estiver longe demais. */
export function solveNumbers(pieces: Piece[], targets: Record<number, number>): Hint | null {
  const entries = Object.entries(targets).map(([n, cell]) => [Number(n), cell] as const)
  if (entries.some(([n, cell]) => cell !== n - 1)) return searchNumbers(pieces, new Map(entries))
  // Uma etapa por vez, sem mexer nas prontas: cada dica avança, por mais longe que esteja o fim.
  const locked: number[] = []
  for (const stage of STAGES) {
    const cells = stage.filter((n) => n in targets).map((n) => n - 1)
    const goal = Object.fromEntries(cells.map((cell) => [cell + 1, cell]))
    if (!meets(pieces, { numbers: goal })) return searchNumbers(pieces, new Map(cells.map((c) => [c + 1, c])), locked)
    locked.push(...cells)
  }
  return null
}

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
      const options = around(empty).filter((cell) => cell !== previous)
      const next = options[randomInt(options.length)]
      grid[empty] = grid[next]
      grid[next] = 0
      previous = empty
      empty = next
    }
    pieces = numberPieces(grid)
  } while (isSolved(pieces))
  return { pieces, minMoves: null }
}
