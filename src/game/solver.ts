import { COLS, GOAL, ROWS, type Piece, type Point } from './board'
import { EXIT, type Goal } from './goal'

export type Difficulty = 'easy' | 'medium' | 'hard'

/** Faixa de movimentos mínimos de cada dificuldade. */
export const RANGES: Record<Difficulty, [number, number]> = {
  easy: [5, 20],
  medium: [21, 45],
  hard: [46, Infinity],
}

export interface Stage {
  pieces: Piece[]
  /** `null` quando não se sabe: nos números, calcular levaria tempo demais. */
  minMoves: number | null
}

export interface Hint {
  from: Point
  to: Point
  remaining: number
}

/*
 * Cada estado é uma grade de 20 casas. O canto superior esquerdo guarda o formato
 * da peça; as demais casas cobertas guardam a direção até esse canto. Peças de
 * mesmo formato são intercambiáveis, o que reduz muito a busca.
 * Um movimento = deslizar uma peça por qualquer distância.
 */
const CELLS = COLS * ROWS
const EMPTY = 0
const SHAPES = [
  null,
  { kind: 'small', w: 1, h: 1 },
  { kind: 'domino', w: 2, h: 1 },
  { kind: 'domino', w: 1, h: 2 },
  { kind: 'hero', w: 2, h: 2 },
] as const
const HERO = 4
const GOAL_CELL = GOAL.y * COLS + GOAL.x

/** Casas cobertas pela peça, relativas ao canto: [deslocamento, código gravado]. */
const COVER_LEFT = 5
const COVER_UP = 6
const COVER_DIAGONAL = 7
const TO_ANCHOR = [0, 0, 0, 0, 0, 1, COLS, COLS + 1]
const COVERED: [number, number][][] = [
  [],
  [],
  [[1, COVER_LEFT]],
  [[COLS, COVER_UP]],
  [
    [1, COVER_LEFT],
    [COLS, COVER_UP],
    [COLS + 1, COVER_DIAGONAL],
  ],
]

/** Casas vizinhas de cada casa. */
const ADJACENT = Array.from({ length: CELLS }, (_, cell) => {
  const col = cell % COLS
  return [
    ...(cell >= COLS ? [cell - COLS] : []),
    ...(cell < CELLS - COLS ? [cell + COLS] : []),
    ...(col > 0 ? [cell - 1] : []),
    ...(col < COLS - 1 ? [cell + 1] : []),
  ]
})

/** Só os cantos entram na chave: 5^20 cabe num inteiro exato de 53 bits. */
const POWERS = Array.from({ length: CELLS }, (_, cell) => 5 ** cell)

type Grid = Uint8Array

function paint(grid: Grid, cell: number, code: number) {
  grid[cell] = code
  for (const [offset, cover] of COVERED[code]) grid[cell + offset] = cover
}

function erase(grid: Grid, cell: number, code: number) {
  grid[cell] = EMPTY
  for (const [offset] of COVERED[code]) grid[cell + offset] = EMPTY
}

function canPaint(grid: Grid, cell: number, code: number) {
  const { w, h } = SHAPES[code]!
  if (grid[cell] !== EMPTY || (cell % COLS) + w > COLS || cell + (h - 1) * COLS >= CELLS)
    return false
  for (const [offset] of COVERED[code]) if (grid[cell + offset] !== EMPTY) return false
  return true
}

const keyOf = (grid: Grid) =>
  grid.reduce((key, code, cell) => (code <= HERO ? key + code * POWERS[cell] : key), 0)

/** Chama `visit` para cada movimento possível. `grid` é restaurada ao final. */
function eachMove(
  grid: Grid,
  key: number,
  visit: (key: number, code: number, from: number, to: number) => void,
) {
  const anchors: number[] = []
  for (let cell = 0; cell < CELLS; cell++) {
    if (grid[cell] !== EMPTY) continue
    for (const side of ADJACENT[cell]) {
      if (grid[side] === EMPTY) continue
      const anchor = side - TO_ANCHOR[grid[side]]
      if (!anchors.includes(anchor)) anchors.push(anchor)
    }
  }
  for (const from of anchors) {
    const code = grid[from]
    erase(grid, from, code)
    const reached = [from]
    for (const cell of reached) {
      for (const to of ADJACENT[cell]) {
        if (reached.includes(to) || !canPaint(grid, to, code)) continue
        reached.push(to)
        visit(key + code * (POWERS[to] - POWERS[from]), code, from, to)
      }
    }
    paint(grid, from, code)
  }
}

const codeOf = ({ w, h }: { w: number; h: number }) => SHAPES.findIndex((s) => s?.w === w && s.h === h)

function toGrid(pieces: Piece[]) {
  const grid = new Uint8Array(CELLS)
  for (const p of pieces) {
    paint(grid, cellOf(p), codeOf(p))
  }
  return grid
}

function toPieces(grid: Grid): Piece[] {
  const pieces: Piece[] = []
  grid.forEach((code, cell) => {
    const shape = SHAPES[code]
    if (shape) pieces.push({ ...shape, id: `p${pieces.length}`, ...toPoint(cell) })
  })
  return pieces
}

const toPoint = (cell: number): Point => ({ x: cell % COLS, y: Math.floor(cell / COLS) })

const cellOf = ({ x, y }: Point) => y * COLS + x

function goalTest(goal: Goal): (grid: Grid) => boolean {
  if ('clear' in goal) {
    const cells = goal.clear.map(cellOf)
    return (grid) => cells.every((cell) => grid[cell] === EMPTY)
  }
  if (!('place' in goal)) throw new Error('Os números têm o próprio resolvedor.')
  const cell = cellOf(goal.place)
  const code = codeOf(goal.place)
  return (grid) => grid[cell] === code
}

/** Próximo movimento do caminho mais curto até o objetivo, ou null se não houver. */
export function solve(pieces: Piece[], goal: Goal = EXIT): Hint | null {
  const start = toGrid(pieces)
  const done = goalTest(goal)
  if (done(start)) return null
  const seen = new Set([keyOf(start)])
  const queue = [{ grid: start, key: keyOf(start), depth: 0, from: -1, to: -1 }]
  let hint: Hint | null = null
  for (const state of queue) {
    eachMove(state.grid, state.key, (key, code, from, to) => {
      if (hint || seen.has(key)) return
      seen.add(key)
      const first = state.depth ? { from: state.from, to: state.to } : { from, to }
      const depth = state.depth + 1
      // `state.grid` está sem a peça que anda.
      const grid = state.grid.slice()
      paint(grid, to, code)
      if (done(grid)) {
        hint = { from: toPoint(first.from), to: toPoint(first.to), remaining: depth }
        return
      }
      queue.push({ grid, key, depth, ...first })
    })
    if (hint) break
  }
  return hint
}

/** Todos os estados alcançáveis e a distância mínima de cada um até a solução. */
function explore(start: Grid) {
  const index = new Map([[keyOf(start), 0]])
  const grids = [start]
  const keys = [keyOf(start)]
  const links: number[][] = []
  for (let i = 0; i < grids.length; i++) {
    const link: number[] = []
    eachMove(grids[i], keys[i], (key, code, _from, to) => {
      let next = index.get(key)
      if (next === undefined) {
        next = grids.length
        const grid = grids[i].slice()
        paint(grid, to, code)
        index.set(key, next)
        grids.push(grid)
        keys.push(key)
      }
      link.push(next)
    })
    links.push(link)
  }

  const depth = new Int16Array(grids.length).fill(-1)
  const queue = grids.flatMap((grid, i) => (grid[GOAL_CELL] === HERO ? [i] : []))
  for (const i of queue) depth[i] = 0
  for (const i of queue) {
    for (const next of links[i]) {
      if (depth[next] >= 0) continue
      depth[next] = depth[i] + 1
      queue.push(next)
    }
  }
  return { grids, depth }
}

/** Sorteio reproduzível: a mesma semente dá sempre a mesma sequência. */
function seededRandom(seed: string) {
  let state = 2166136261
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

type RandomInt = (max: number) => number

export function randomIntFrom(seed?: string): RandomInt {
  const random = seed === undefined ? Math.random : seededRandom(seed)
  return (max) => Math.floor(random() * max)
}

/** Tabuleiro sorteado, já resolvido, com exatamente duas casas livres. */
function randomSolvedGrid(randomInt: RandomInt) {
  const grid = new Uint8Array(CELLS)
  paint(grid, GOAL_CELL, HERO)
  const dominoes = 3 + randomInt(3)
  for (let placed = 0; placed < dominoes; ) {
    const spots = ADJACENT.flatMap((_, cell) =>
      [2, 3].filter((code) => canPaint(grid, cell, code)).map((code) => [cell, code]),
    )
    if (!spots.length) return null
    const [cell, code] = spots[randomInt(spots.length)]
    paint(grid, cell, code)
    placed++
  }
  const free = [...grid.keys()].filter((cell) => grid[cell] === EMPTY)
  while (free.length > 2) paint(grid, free.splice(randomInt(free.length), 1)[0], 1)
  return grid
}

/**
 * Sorteia peças numa posição já resolvida, explora tudo que se alcança a partir
 * dela e escolhe um embaralhamento na faixa pedida. Como os movimentos são
 * reversíveis, toda fase gerada tem solução e `minMoves` é exato.
 * Com `seed`, o resultado é sempre o mesmo.
 */
export function generate(difficulty: Difficulty, seed?: string): Stage {
  const randomInt = randomIntFrom(seed)
  const [min, max] = RANGES[difficulty]
  for (;;) {
    const seed = randomSolvedGrid(randomInt)
    if (!seed) continue
    const { grids, depth } = explore(seed)
    const options = [...depth.keys()].filter((i) => depth[i] >= min && depth[i] <= max)
    if (!options.length) continue
    const chosen = options[randomInt(options.length)]
    return { pieces: toPieces(grids[chosen]), minMoves: depth[chosen] }
  }
}
