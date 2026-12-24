import type { Difficulty } from '../game/solver'

/*
 * Não há servidor: cada navegador guarda a própria cópia da sala e é a única
 * autoridade sobre as próprias partidas. Ao se encontrarem, os dois só trocam
 * essas partidas, então não há conflito possível e a ordem não importa.
 */

export interface RunResult {
  /** `null` quando o jogador desistiu ou passou do tempo do outro. */
  ms: number | null
  moves: number
  /** Encerrada porque o relógio passou do tempo do adversário. */
  late?: boolean
}

interface Run {
  startedAt: number
  result: RunResult | null
}

/** Partida como o adversário a conhece. */
export type SharedRun = RunResult | 'playing'

export interface Sync {
  id: string
  name: string
  runs: SharedRun[]
}

export type Role = 'host' | 'guest'

export interface Room {
  code: string
  role: Role
  /** Identifica este navegador, para reconhecê-lo quando voltar. */
  id: string
  name: string
  round: number
  /** Uma partida por rodada, na ordem. */
  runs: Run[]
  rival: Sync | null
}

export interface PlayerView {
  name: string
  score: number
  status: 'idle' | 'playing' | 'done'
}

export interface RoundResult {
  round: number
  /** Assento do vencedor, ou `null` em caso de empate. */
  winner: number | null
  /** `null` para quem não chegou a terminar porque o outro desistiu. */
  runs: (RunResult | null)[]
}

export interface RoomView {
  code: string
  round: number
  /** Quem criou a sala ocupa o assento 0. */
  you: number
  /** `null` enquanto o adversário não apareceu. */
  players: (PlayerView | null)[]
  startedAt: number | null
  yourRun: RunResult | null
  /** A rodada atual já tem resultado? */
  finished: boolean
  results: RoundResult[]
}

export const MAX_NAME = 16
export const CODE_LENGTH = 6
/** Sem caracteres que se confundem ao ditar o código (0/O, 1/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** A primeira letra do código diz a dificuldade da sala. */
const LEVELS: Record<string, Difficulty> = { F: 'easy', M: 'medium', D: 'hard' }

export function createCode(difficulty: Difficulty) {
  const letter = Object.keys(LEVELS).find((l) => LEVELS[l] === difficulty)!
  const random = crypto.getRandomValues(new Uint8Array(CODE_LENGTH - 1))
  return letter + Array.from(random, (n) => ALPHABET[n % ALPHABET.length]).join('')
}

export const isCode = (code: string) =>
  code.length === CODE_LENGTH && code[0] in LEVELS && [...code].every((c) => ALPHABET.includes(c))

export const difficultyOf = (code: string) => LEVELS[code[0]]

/** Mesma semente, mesma fase: os dois a geram sem precisar conversar. */
export const seedOf = (code: string, round: number) => `${code}-${round}`

export const syncOf = ({ id, name, runs }: Room): Sync => ({
  id,
  name,
  runs: runs.map((run) => run.result ?? 'playing'),
})

const isAmount = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0

const isSharedRun = (run: unknown): run is SharedRun => {
  if (run === 'playing') return true
  if (typeof run !== 'object' || run === null) return false
  const { ms, moves } = run as Partial<RunResult>
  return (ms === null || isAmount(ms)) && isAmount(moves)
}

/** Confere o que chegou do outro navegador antes de usar. */
export function parseSync(data: unknown): Sync | null {
  if (typeof data !== 'object' || data === null) return null
  const { id, name, runs } = data as Partial<Sync>
  if (typeof id !== 'string' || !id || typeof name !== 'string') return null
  if (!Array.isArray(runs) || !runs.every(isSharedRun)) return null
  return { id, name: name.slice(0, MAX_NAME) || 'Adversário', runs }
}

/** Fecha quando os dois terminam ou assim que um perde sem terminar. `undefined` = em aberto. */
function winnerOf(runs: (RunResult | null)[]) {
  const loser = runs.findIndex((run) => run?.ms === null)
  if (loser < 0 && runs.includes(null)) return undefined
  const [a, b] = runs.map((run) => run?.ms ?? Infinity)
  if (a !== b) return a < b ? 0 : 1
  return runs.includes(null) ? 1 - loser : null
}

export function viewOf(room: Room): RoomView {
  const you = room.role === 'host' ? 0 : 1
  const seated = <T>(mine: T, theirs: T) => (you === 0 ? [mine, theirs] : [theirs, mine])
  const mine = syncOf(room).runs
  const theirs = room.rival?.runs ?? []

  const results: RoundResult[] = []
  const ended = (run: SharedRun | undefined) => (run && run !== 'playing' ? run : null)
  for (let i = 0; room.rival && i < room.round; i++) {
    const runs = seated(ended(mine[i]), ended(theirs[i]))
    const winner = winnerOf(runs)
    if (winner === undefined) break
    results.push({ round: i + 1, winner, runs })
  }

  const player = (seat: number, name: string, run: SharedRun | undefined): PlayerView => ({
    name,
    score: results.filter((r) => r.winner === seat).length,
    status: !run ? 'idle' : run === 'playing' ? 'playing' : 'done',
  })
  const current = room.round - 1
  return {
    code: room.code,
    round: room.round,
    you,
    players: seated<PlayerView | null>(
      player(you, room.name, mine[current]),
      room.rival && player(1 - you, room.rival.name, theirs[current]),
    ),
    startedAt: room.runs[current]?.startedAt ?? null,
    yourRun: room.runs[current]?.result ?? null,
    finished: results.length === room.round,
    results,
  }
}

export function startRun(room: Room, now: number): Room {
  if (room.runs.length >= room.round) return room
  return { ...room, runs: [...room.runs, { startedAt: now, result: null }] }
}

/** Instante em que a partida atual já não pode mais ser vencida, se houver. */
export function deadlineOf(room: Room): number | null {
  const run = room.runs[room.round - 1]
  const theirs = room.rival?.runs[room.round - 1]
  if (!run || run.result || !theirs || theirs === 'playing' || theirs.ms === null) return null
  return run.startedAt + theirs.ms
}

/** Encerra a partida se o relógio já passou do tempo do adversário. */
export function expireRun(room: Room, now: number): Room {
  const deadline = deadlineOf(room)
  if (deadline === null || now <= deadline) return room
  const run = { ...room.runs[room.round - 1], result: { ms: null, moves: 0, late: true } }
  return { ...room, runs: room.runs.with(room.round - 1, run) }
}

/** Fecha a partida atual. `moves` nulo significa desistência. */
export function endRun(room: Room, now: number, moves: number | null): Room {
  const run = room.runs[room.round - 1]
  if (!run || run.result) return room
  const result = moves === null ? { ms: null, moves: 0 } : { ms: Math.max(0, now - run.startedAt), moves }
  return { ...room, runs: room.runs.with(room.round - 1, { ...run, result }) }
}

export function nextRound(room: Room): Room {
  if (!viewOf(room).finished) return room
  // Se o outro desistiu antes de você começar, a rodada ainda ocupa seu lugar na lista.
  const { runs } = startRun(room, 0)
  return { ...room, runs, round: room.round + 1 }
}
