import { randomBytes, randomInt } from 'node:crypto'
import type { Move, RoomView, RoundResult, RunResult } from '../src/duel/types.ts'
import { isSolved, trackFor, type Piece } from '../src/game/board.ts'
import { RANGES, type Difficulty, type Stage } from '../src/game/solver.ts'

export class DuelError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

interface Run {
  startedAt: number
  result: RunResult | null
}

interface Player {
  name: string
  token: string
  run: Run | null
}

interface Room {
  code: string
  version: number
  touchedAt: number
  difficulty: Difficulty
  round: number
  stage: Stage
  players: Player[]
  results: RoundResult[]
}

const SEATS = 2
const MAX_ROOMS = 2000
const ROOM_LIFETIME = 24 * 60 * 60 * 1000
const MAX_NAME = 16
/** Sem caracteres que se confundem ao ditar o código (0/O, 1/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const cleanName = (name: unknown) => {
  const text = typeof name === 'string' ? name.trim().slice(0, MAX_NAME) : ''
  if (!text) throw new DuelError(400, 'Escreva seu nome.')
  return text
}

const checkDifficulty = (value: unknown) => {
  if (typeof value !== 'string' || !Object.hasOwn(RANGES, value))
    throw new DuelError(400, 'Dificuldade inválida.')
  return value as Difficulty
}

/** Refaz os movimentos a partir da fase; só aceita se forem legais e resolverem. */
export function isValidSolution(start: Piece[], moves: unknown) {
  if (!Array.isArray(moves)) return false
  let pieces = start
  for (const move of moves as Partial<Move>[]) {
    const piece = pieces.find((p) => p.id === move?.id)
    const to = move?.to
    if (!piece || !to) return false
    const target = trackFor(piece, pieces).nodes.find((n) => n.x === to.x && n.y === to.y)
    if (!target) return false
    pieces = pieces.map((p) => (p === piece ? { ...p, ...target } : p))
  }
  return isSolved(pieces)
}

function winnerOf(runs: RunResult[]) {
  const [a, b] = runs.map((run) => run.ms ?? Infinity)
  if (a === b) return null
  return a < b ? 0 : 1
}

/** Salas de duelo, guardadas em memória. */
export function createRooms(generate: (d: Difficulty) => Stage, now: () => number = Date.now) {
  const rooms = new Map<string, Room>()

  function dropStale() {
    for (const [code, room] of rooms)
      if (now() - room.touchedAt > ROOM_LIFETIME) rooms.delete(code)
  }

  function find(code: string) {
    const room = rooms.get(code.toUpperCase())
    if (!room) throw new DuelError(404, 'Sala não encontrada.')
    return room
  }

  function enter(code: string, token: string) {
    const room = find(code)
    const seat = room.players.findIndex((p) => p.token === token)
    if (seat < 0) throw new DuelError(403, 'Você não está nesta sala.')
    room.touchedAt = now()
    return { room, seat, player: room.players[seat] }
  }

  const isFinished = (room: Room) => room.results.at(-1)?.round === room.round

  function addPlayer(room: Room, name: string) {
    const token = randomBytes(18).toString('base64url')
    room.players.push({ name, token, run: null })
    room.version++
    return { token, room: view(room, room.players.length - 1) }
  }

  function view(room: Room, you: number): RoomView {
    const { run } = room.players[you]
    return {
      code: room.code,
      version: room.version,
      you,
      players: room.players.map((p, seat) => ({
        name: p.name,
        score: room.results.filter((r) => r.winner === seat).length,
        status: !p.run ? 'idle' : p.run.result ? 'done' : 'playing',
      })),
      round: room.round,
      difficulty: room.difficulty,
      stage: run && { pieces: room.stage.pieces, elapsed: now() - run.startedAt },
      yourRun: run?.result ?? null,
      finished: isFinished(room),
      results: room.results,
    }
  }

  function endRun(room: Room, run: Run, result: RunResult) {
    run.result = result
    const runs = room.players.flatMap((p) => p.run?.result ?? [])
    if (runs.length === SEATS)
      room.results.push({ round: room.round, winner: winnerOf(runs), runs })
    room.version++
  }

  return {
    create(name: unknown, difficulty: unknown) {
      const cleanedName = cleanName(name)
      const level = checkDifficulty(difficulty)
      dropStale()
      if (rooms.size >= MAX_ROOMS) throw new DuelError(503, 'Há salas demais agora. Tente mais tarde.')
      let code
      do {
        code = Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
      } while (rooms.has(code))
      const room: Room = {
        code,
        version: 0,
        touchedAt: now(),
        difficulty: level,
        round: 1,
        stage: generate(level),
        players: [],
        results: [],
      }
      rooms.set(code, room)
      return addPlayer(room, cleanedName)
    },

    join(code: string, name: unknown) {
      const room = find(code)
      if (room.players.length >= SEATS) throw new DuelError(409, 'Esta sala já tem dois jogadores.')
      room.touchedAt = now()
      return addPlayer(room, cleanName(name))
    },

    look(code: string, token: string) {
      const { room, seat } = enter(code, token)
      return view(room, seat)
    },

    start(code: string, token: string) {
      const { room, seat, player } = enter(code, token)
      // Repetir o pedido não reinicia o relógio.
      if (!player.run) {
        player.run = { startedAt: now(), result: null }
        room.version++
      }
      return view(room, seat)
    },

    finish(code: string, token: string, round: unknown, moves: unknown) {
      const { room, seat, player } = enter(code, token)
      const { run } = player
      if (round === room.round && run && !run.result) {
        const ms = now() - run.startedAt
        if (!isValidSolution(room.stage.pieces, moves))
          throw new DuelError(422, 'A solução enviada não confere.')
        endRun(room, run, { ms, moves: (moves as Move[]).length })
      }
      return view(room, seat)
    },

    giveUp(code: string, token: string, round: unknown) {
      const { room, seat, player } = enter(code, token)
      if (round === room.round && player.run && !player.run.result)
        endRun(room, player.run, { ms: null, moves: 0 })
      return view(room, seat)
    },

    /** Avança a rodada. Se os dois clicarem, só o primeiro pedido vale. */
    next(code: string, token: string, round: unknown, difficulty: unknown) {
      const { room, seat } = enter(code, token)
      const level = checkDifficulty(difficulty)
      if (round === room.round && isFinished(room)) {
        room.stage = generate(level)
        room.difficulty = level
        room.round++
        for (const player of room.players) player.run = null
        room.version++
      }
      return view(room, seat)
    },
  }
}
