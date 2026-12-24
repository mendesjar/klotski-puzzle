export const COLS = 4
export const ROWS = 5
/** Canto superior esquerdo da peça principal quando a fase está resolvida. */
export const GOAL = { x: 1, y: 3 }

export type Kind = 'small' | 'domino' | 'hero'

export interface Point {
  x: number
  y: number
}

export interface Piece extends Point {
  id: string
  kind: Kind
  w: number
  h: number
}

type Rect = Pick<Piece, 'x' | 'y' | 'w' | 'h'>

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

export function fits(rect: Rect, others: Rect[]) {
  return (
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.x + rect.w <= COLS &&
    rect.y + rect.h <= ROWS &&
    !others.some((other) => overlaps(rect, other))
  )
}

export const isSolved = (pieces: Piece[]) =>
  pieces.some((p) => p.kind === 'hero' && p.x === GOAL.x && p.y === GOAL.y)

export const samePlace = (a: Rect, b: Rect) =>
  a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h

/** O tabuleiro montado reproduz o padrão? Peças do mesmo formato são equivalentes. */
export const matchesPattern = (placed: Piece[], pattern: Piece[]) =>
  placed.length === pattern.length &&
  pattern.every((slot) => placed.some((p) => samePlace(p, slot)))

export interface Track {
  nodes: Point[]
  edges: [Point, Point][]
}

/** Todas as posições que a peça alcança deslizando, e os trechos entre elas. */
export function trackFor(piece: Piece, pieces: Piece[]): Track {
  const others = pieces.filter((p) => p.id !== piece.id)
  const nodes: Point[] = [{ x: piece.x, y: piece.y }]
  const edges: [Point, Point][] = []
  for (const node of nodes) {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = { x: node.x + dx, y: node.y + dy }
      if (!fits({ ...next, w: piece.w, h: piece.h }, others)) continue
      edges.push([node, next])
      if (!nodes.some((n) => n.x === next.x && n.y === next.y)) nodes.push(next)
    }
  }
  return { nodes, edges }
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export const nearest = (point: Point, candidates: Point[]) =>
  candidates.reduce((best, c) => (distance(c, point) < distance(best, point) ? c : best))

/** Curva de ímã: a peça gruda nas pontas do trecho e "salta" no meio. */
const magnetCurve = (t: number) => t - (Math.sin(2 * Math.PI * t) / (2 * Math.PI)) * 0.8

/** Prende o ponteiro ao trilho da peça, com atração magnética para as casas. */
export function slideAlong(track: Track, target: Point): Point {
  let best = track.nodes[0]
  let bestDistance = distance(best, target)
  for (const [a, b] of track.edges) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const t = Math.min(1, Math.max(0, (target.x - a.x) * dx + (target.y - a.y) * dy))
    const d = distance({ x: a.x + dx * t, y: a.y + dy * t }, target)
    if (d < bestDistance) {
      const m = magnetCurve(t)
      best = { x: a.x + dx * m, y: a.y + dy * m }
      bestDistance = d
    }
  }
  return best
}

const MAGNET_RADIUS = 0.8

/** Casa livre mais próxima que "puxa" uma peça solta na montagem, se houver. */
export function magnetSlot(piece: Rect, others: Rect[]): Point | null {
  let best: Point | null = null
  for (let y = 0; y <= ROWS - piece.h; y++) {
    for (let x = 0; x <= COLS - piece.w; x++) {
      const d = distance({ x, y }, piece)
      if (d > MAGNET_RADIUS || (best && d >= distance(best, piece))) continue
      if (fits({ ...piece, x, y }, others)) best = { x, y }
    }
  }
  return best
}

/** Quanto mais perto da casa, mais forte o puxão. */
export function pullTowards(position: Point, slot: Point): Point {
  const strength = Math.min(1, distance(position, slot) / MAGNET_RADIUS) ** 1.5
  return {
    x: slot.x + (position.x - slot.x) * strength,
    y: slot.y + (position.y - slot.y) * strength,
  }
}

/** Distribui as peças na bandeja, das maiores para as menores. */
export function packTray(pieces: Piece[], cols: number) {
  const order: Kind[] = ['hero', 'domino', 'small']
  const slots: Record<string, Point> = {}
  const taken: Rect[] = []
  let rows = 0
  const sorted = [...pieces].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
  for (const { id, w, h } of sorted) {
    for (let i = 0; ; i++) {
      const rect = { x: i % cols, y: Math.floor(i / cols), w, h }
      if (rect.x + w > cols || taken.some((t) => overlaps(rect, t))) continue
      taken.push(rect)
      slots[id] = { x: rect.x, y: rect.y }
      rows = Math.max(rows, rect.y + h)
      break
    }
  }
  return { slots, rows }
}
