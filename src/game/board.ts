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
  /** Só no jogo dos números. */
  number?: number
  /** Presa ao tabuleiro: não anda nem é empurrada. */
  fixed?: boolean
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

export const hasNumbers = (pieces: Piece[]) => pieces.some((p) => p.number !== undefined)

export const isSolved = (pieces: Piece[]) =>
  hasNumbers(pieces)
    ? pieces.every((p) => p.number === undefined || p.y * COLS + p.x === p.number - 1)
    : pieces.some((p) => p.kind === 'hero' && p.x === GOAL.x && p.y === GOAL.y)

export const samePlace = (a: Rect, b: Rect) =>
  a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h

/** O tabuleiro montado reproduz o padrão? Peças do mesmo formato são equivalentes. */
export const matchesPattern = (placed: Piece[], pattern: Piece[]) =>
  placed.length === pattern.length &&
  pattern.every((slot) => placed.some((p) => samePlace(p, slot)))

/** Peças que vão junto quando a da mão avança em linha reta. */
interface Push {
  direction: Point
  /** `gap`: quantas casas a da mão anda até encostar nesta. */
  followers: { piece: Piece; gap: number }[]
}

export interface Track {
  nodes: Point[]
  edges: [Point, Point][]
  pushes: Push[]
}

const DIRECTIONS: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]

const shift = <T extends Point>(piece: T, { x, y }: Point, by: number): T => ({
  ...piece,
  x: piece.x + x * by,
  y: piece.y + y * by,
})

/** Todas as posições que a peça alcança deslizando ou empurrando, e os trechos entre elas. */
export function trackFor(piece: Piece, pieces: Piece[]): Track {
  if (piece.fixed) return { nodes: [{ x: piece.x, y: piece.y }], edges: [], pushes: [] }
  const others = pieces.filter((p) => p.id !== piece.id)
  let nodes: Point[] = [{ x: piece.x, y: piece.y }]
  let edges: [Point, Point][] = []
  for (const node of nodes) {
    for (const direction of DIRECTIONS) {
      const next = shift(node, direction, 1)
      if (!fits({ ...next, w: piece.w, h: piece.h }, others)) continue
      edges.push([node, next])
      if (!nodes.some((n) => n.x === next.x && n.y === next.y)) nodes.push(next)
    }
  }

  const pushes: Push[] = []
  for (const direction of DIRECTIONS) {
    let followers: Push['followers'] = []
    for (let step = 1; ; step++) {
      const next = advance(piece, others, followers, direction, step)
      if (!next) break
      const at = shift(nodes[0], direction, step)
      if (next.length) {
        // Num tabuleiro vazio, também se chegaria aqui contornando. Em linha reta, vale empurrar.
        const away = (n: Point) => n.x !== at.x || n.y !== at.y
        nodes = nodes.filter(away)
        edges = edges.filter((edge) => edge.every(away))
      }
      followers = next
      if (!followers.length) continue
      nodes.push(at)
      edges.push([shift(nodes[0], direction, step - 1), at])
    }
    if (followers.length) pushes.push({ direction, followers })
  }
  return { nodes, edges, pushes }
}

/** Quem vai junto se a peça avançar `step` casas, ou `null` se não houver espaço. */
function advance(
  piece: Piece,
  others: Piece[],
  before: Push['followers'],
  direction: Point,
  step: number,
): Push['followers'] | null {
  const followers = [...before]
  const moved = [shift(piece, direction, step), ...followers.map((f) => shift(f.piece, direction, step - f.gap))]
  // A lista cresce durante a volta: cada peça empurrada pode encostar em outra.
  for (const rect of moved) {
    if (!fits(rect, [])) return null
    for (const other of others) {
      if (followers.some((f) => f.piece.id === other.id) || !overlaps(rect, other)) continue
      if (other.fixed) return null
      followers.push({ piece: other, gap: step - 1 })
      moved.push(shift(other, direction, 1))
    }
  }
  return followers
}

/** Onde estão as peças empurradas quando a da mão chega a `position`, da mais à frente para a mais atrás. */
export function pushedBy({ pushes }: Track, piece: Piece, position: Point): Piece[] {
  const dx = position.x - piece.x
  const dy = position.y - piece.y
  for (const { direction: d, followers } of pushes) {
    const ahead = dx * d.x + dy * d.y
    if (ahead <= 0 || Math.abs(dx * d.y) + Math.abs(dy * d.x) > 0.001) continue
    return followers
      .filter((f) => ahead > f.gap)
      .map((f) => shift(f.piece, d, ahead - f.gap))
      .sort((a, b) => (b.x - a.x) * d.x + (b.y - a.y) * d.y)
  }
  return []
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
