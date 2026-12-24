import { beforeEach, describe, expect, it } from 'vitest'
import { generate } from '../game/solver'
import {
  createCode,
  difficultyOf,
  endRun,
  isCode,
  nextRound,
  parseSync,
  seedOf,
  startRun,
  syncOf,
  viewOf,
  type Role,
  type Room,
} from './room'

const newRoom = (role: Role, name: string): Room => ({
  code: 'FABCDE', role, id: name, name, round: 1, runs: [], rival: null,
})
const play = (room: Room, ms: number | null) =>
  endRun(startRun(room, 1000), 1000 + (ms ?? 0), ms === null ? null : 7)
/** Entrega ao primeiro o que o segundo tem a contar, como na rede. */
const hear = (room: Room, from: Room): Room => ({
  ...room,
  rival: parseSync(JSON.parse(JSON.stringify(syncOf(from)))),
})

let ana: Room
let bia: Room
beforeEach(() => {
  ana = newRoom('host', 'Ana')
  bia = newRoom('guest', 'Bia')
})

describe('duelo', () => {
  it('só decide quando os dois terminam, e os dois veem o mesmo', () => {
    ana = play(ana, 9000)
    bia = hear(startRun(bia, 0), ana)
    expect(viewOf(bia)).toMatchObject({ finished: false, results: [] })
    bia = endRun(bia, 7000, 5)
    ana = hear(ana, bia)
    const { results, players } = viewOf(ana)
    expect(results).toEqual([
      { round: 1, winner: 1, runs: [{ ms: 9000, moves: 7 }, { ms: 7000, moves: 5 }] },
    ])
    expect(players.map((p) => p?.score)).toEqual([0, 1])
    expect(viewOf(bia).results).toEqual(results)
  })

  it('acumula o placar mesmo se um avançar antes do outro', () => {
    ana = play(ana, 5000)
    bia = hear(play(bia, 6000), ana)
    ana = play(nextRound(hear(ana, bia)), 3000)
    bia = hear(bia, ana)
    expect(viewOf(bia)).toMatchObject({ round: 1, finished: true })
    bia = play(nextRound(bia), null)
    expect(viewOf(bia).players.map((p) => p?.score)).toEqual([2, 0])
    expect(viewOf(hear(ana, bia)).results).toEqual(viewOf(bia).results)
  })

  it('empata com tempos iguais ou se os dois desistirem', () => {
    for (const ms of [4000, null])
      expect(viewOf(hear(play(ana, ms), play(bia, ms))).results[0].winner).toBeNull()
  })

  it('não reinicia o relógio, não refaz o resultado e não pula rodada', () => {
    const started = startRun(ana, 1000)
    expect(startRun(started, 9999)).toBe(started)
    const ended = endRun(started, 3000, 4)
    expect(endRun(ended, 1500, 1)).toBe(ended)
    expect(nextRound(ended)).toBe(ended)
  })

  it('gera códigos válidos e a mesma fase nos dois lados', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) {
      const code = createCode(level)
      expect(isCode(code)).toBe(true)
      expect(difficultyOf(code)).toBe(level)
    }
    for (const bad of ['', 'FABC', 'XABCDE', 'FABCD0']) expect(isCode(bad)).toBe(false)
    const first = generate('easy', seedOf('FABCDE', 1))
    expect(generate('easy', seedOf('FABCDE', 1))).toEqual(first)
    expect(generate('easy', seedOf('FABCDE', 2))).not.toEqual(first)
  })

  it('ignora mensagens malformadas', () => {
    const good = syncOf(play(ana, 10))
    expect(parseSync(good)).toEqual(good)
    for (const bad of [null, 'oi', {}, { ...good, id: 1 }, { ...good, runs: {} },
      { ...good, runs: [null] }, { ...good, runs: [{ ms: '1', moves: 1 }] }, { ...good, runs: [{ ms: NaN, moves: 1 }] }])
      expect(parseSync(bad)).toBeNull()
  })
})
