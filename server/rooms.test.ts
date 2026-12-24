import { beforeEach, describe, expect, it } from 'vitest'
import type { Piece } from '../src/game/board.ts'
import { createRooms } from './rooms.ts'

// Principal a um passo da saída, com a peça pequena "s" livre ao lado.
const pieces: Piece[] = [
  { id: 'hero', kind: 'hero', x: 0, y: 3, w: 2, h: 2 },
  { id: 's', kind: 'small', x: 3, y: 0, w: 1, h: 1 },
]
const solution = [{ id: 'hero', from: { x: 0, y: 3 }, to: { x: 1, y: 3 } }]

let time = 0
let rooms: ReturnType<typeof createRooms>
let code: string
let ana: string
let bia: string

beforeEach(() => {
  time = 1_000_000
  rooms = createRooms(() => ({ pieces, minMoves: 1 }), () => time)
  const created = rooms.create('Ana', 'easy')
  code = created.room.code
  ana = created.token
  bia = rooms.join(code, 'Bia').token
})

function play(token: string, ms: number, round = 1) {
  rooms.start(code, token)
  time += ms
  return rooms.finish(code, token, round, solution)
}

describe('duelo', () => {
  it('vence o menor tempo, mesmo jogando em horários diferentes', () => {
    const waiting = play(ana, 9000)
    expect(waiting.finished).toBe(false)
    expect(waiting.yourRun).toEqual({ ms: 9000, moves: 1 })
    time += 3_600_000
    const end = play(bia, 7000)
    expect(end.finished).toBe(true)
    expect(end.results).toEqual([
      { round: 1, winner: 1, runs: [{ ms: 9000, moves: 1 }, { ms: 7000, moves: 1 }] },
    ])
    expect(end.players.map((p) => p.score)).toEqual([0, 1])
  })

  it('esconde a fase até começar e o tempo do adversário até o fim', () => {
    play(ana, 9000)
    const view = rooms.look(code, bia)
    expect(view.stage).toBeNull()
    expect(view.results).toEqual([])
    expect(JSON.stringify(view)).not.toContain('9000')
    expect(rooms.start(code, bia).stage?.pieces).toEqual(pieces)
  })

  it('acumula o placar entre rodadas e avança só uma vez', () => {
    play(ana, 5000)
    play(bia, 6000)
    rooms.next(code, ana, 1, 'hard')
    const view = rooms.next(code, bia, 1, 'easy')
    expect(view).toMatchObject({ round: 2, difficulty: 'hard', finished: false, stage: null })
    play(ana, 5000, 2)
    expect(play(bia, 5000, 2).results[1].winner).toBeNull()
    expect(rooms.look(code, ana).players.map((p) => p.score)).toEqual([1, 0])
  })

  it('não reinicia o relógio nem avança antes dos dois terminarem', () => {
    rooms.start(code, ana)
    time += 4000
    expect(rooms.start(code, ana).stage?.elapsed).toBe(4000)
    expect(rooms.next(code, ana, 1, 'easy').round).toBe(1)
  })

  it('desistir dá a vitória ao outro', () => {
    rooms.start(code, ana)
    rooms.giveUp(code, ana, 1)
    expect(play(bia, 60_000).results[0].winner).toBe(1)
  })

  it('recusa soluções falsas', () => {
    rooms.start(code, ana)
    const jump = [{ id: 's', to: { x: 0, y: 4 } }, ...solution]
    for (const moves of [[], null, [null], [{ id: 'x', to: { x: 1, y: 3 } }], jump])
      expect(() => rooms.finish(code, ana, 1, moves)).toThrow('não confere')
    expect(rooms.look(code, ana).yourRun).toBeNull()
  })

  it('protege a sala', () => {
    expect(() => rooms.join(code, 'Caio')).toThrow('dois jogadores')
    expect(() => rooms.look(code, 'outro')).toThrow('não está nesta sala')
    expect(() => rooms.look('ZZZZZ', ana)).toThrow('não encontrada')
    expect(() => rooms.create('  ', 'easy')).toThrow('nome')
    expect(() => rooms.create('Ana', 'toString')).toThrow('Dificuldade')
    time += 25 * 60 * 60 * 1000
    rooms.create('Nova', 'easy')
    expect(() => rooms.look(code, ana)).toThrow('não encontrada')
  })
})
