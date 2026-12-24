import type { Piece, Point } from '../game/board.ts'
import type { Difficulty } from '../game/solver.ts'

/** Uma peça deslizada de uma casa a outra. */
export interface Move {
  id: string
  from: Point
  to: Point
}

export type RunStatus = 'idle' | 'playing' | 'done'

export interface PlayerView {
  name: string
  score: number
  status: RunStatus
}

export interface RunResult {
  /** `null` quando o jogador desistiu. */
  ms: number | null
  moves: number
}

export interface RoundResult {
  round: number
  /** Assento do vencedor, ou `null` em caso de empate. */
  winner: number | null
  runs: RunResult[]
}

/** O que um jogador pode saber da sala neste momento. */
export interface RoomView {
  code: string
  /** Cresce a cada mudança; serve para descartar respostas atrasadas. */
  version: number
  you: number
  players: PlayerView[]
  round: number
  difficulty: Difficulty
  /** Só vem depois que você começa, para ninguém estudar a fase antes. */
  stage: { pieces: Piece[]; elapsed: number } | null
  /** Seu resultado, assim que terminar. O do adversário só sai no fim da rodada. */
  yourRun: RunResult | null
  /** A rodada atual já tem resultado? */
  finished: boolean
  results: RoundResult[]
}

export interface Seat {
  code: string
  token: string
}
