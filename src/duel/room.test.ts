import { beforeEach, describe, expect, it } from 'vitest'
import { generate } from '../game/solver'
import { parseEmote } from './emotes'
import {
  createCode,
  difficultyOf,
  endRun,
  farewellOf,
  mergeSync,
  pickLevel,
  expireRun,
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
  code: 'FABCDE', role, id: name, name, round: 1, runs: [], pick: { level: 'easy', rev: 0 }, rival: null,
})
const play = (room: Room, ms: number | null) =>
  endRun(startRun(room, 1000), 1000 + (ms ?? 0), ms === null ? null : 7)
/** Entrega ao primeiro o que o segundo tem a contar, como na rede. */
const hear = (room: Room, from: Room): Room =>
  mergeSync(room, parseSync(JSON.parse(JSON.stringify(syncOf(from))))!)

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

  it('desistir encerra a rodada na hora, com vitória do outro', () => {
    ana = hear(play(ana, null), bia)
    for (const other of [bia, startRun(bia, 0)]) {
      const view = viewOf(hear(other, ana))
      expect(view.finished).toBe(true)
      expect(view.results).toEqual([{ round: 1, winner: 1, runs: [{ ms: null, moves: 0 }, null] }])
      expect(viewOf(hear(ana, other)).results).toEqual(view.results)
    }
    // Quem nem tinha começado segue normalmente na rodada seguinte.
    bia = nextRound(hear(bia, ana))
    expect(viewOf(bia)).toMatchObject({ round: 2, finished: false, startedAt: null })
    bia = play(bia, 3000)
    ana = hear(play(nextRound(ana), 5000), bia)
    expect(viewOf(ana).players.map((p) => p?.score)).toEqual([0, 2])
    // Sem adversário na sala, não há a quem dar a vitória ainda.
    expect(viewOf(play(newRoom('host', 'Ana'), null)).finished).toBe(false)
  })

  it('encerra quando o relógio passa do tempo de quem já terminou', () => {
    ana = play(ana, 5000)
    const playing = hear(startRun(bia, 20_000), ana)
    expect(expireRun(startRun(bia, 0), 1e9).runs[0].result).toBeNull()
    expect(expireRun(playing, 25_000)).toBe(playing)
    bia = expireRun(playing, 25_001)
    expect(viewOf(bia)).toMatchObject({ finished: true, results: [{ winner: 0 }] })
    expect(viewOf(hear(ana, bia)).results).toEqual(viewOf(bia).results)
    // Desistência não vira prazo para o outro.
    const alone = hear(startRun(newRoom('guest', 'Bia'), 0), play(newRoom('host', 'Ana'), null))
    expect(expireRun(alone, 1e9)).toBe(alone)
  })

  it('troca o nível até alguém começar, e a última troca vale para os dois', () => {
    ana = pickLevel(ana, 'medium')
    bia = pickLevel(hear(bia, ana), 'hard')
    ana = hear(ana, bia)
    expect(viewOf(ana)).toMatchObject({ level: 'hard', canPick: true })
    bia = startRun(bia, 0)
    ana = hear(ana, bia)
    expect(viewOf(ana).canPick).toBe(false)
    expect(pickLevel(ana, 'easy')).toBe(ana)
    // Encerrada a rodada, a troca passa a valer para a próxima.
    ana = hear(play(ana, 5000), bia)
    bia = hear(endRun(bia, 4000, 3), ana)
    bia = pickLevel(bia, 'easy')
    expect(viewOf(bia)).toMatchObject({ level: 'hard', nextLevel: 'easy' })
    expect(viewOf(nextRound(hear(hear(ana, bia), bia))).level).toBe('easy')
  })

  it('desempata trocas e inícios simultâneos a favor de quem criou a sala', () => {
    const a = pickLevel(ana, 'medium')
    const b = pickLevel(bia, 'hard')
    expect(viewOf(hear(a, b)).level).toBe('medium')
    expect(viewOf(hear(b, a)).level).toBe('medium')
    const [startedA, startedB] = [startRun(a, 0), startRun(b, 0)]
    expect(hear(startedA, startedB).runs).toHaveLength(1)
    const yielded = hear(startedB, startedA)
    expect(yielded.runs).toHaveLength(0)
    expect(viewOf(yielded).level).toBe('medium')
  })

  it('sair no meio da rodada é derrota; antes de começar, só encerra', () => {
    const leave = (room: Room) => parseSync(farewellOf(room, 9999))!
    let view = viewOf(mergeSync(startRun(ana, 0), leave(startRun(hear(bia, ana), 0))))
    expect(view).toMatchObject({ rivalLeft: true, finished: true, results: [{ winner: 0 }] })
    view = viewOf(mergeSync(ana, leave(hear(bia, ana))))
    expect(view).toMatchObject({ rivalLeft: true, finished: false, canPick: false, results: [] })
  })

  it('entende quem ainda está numa versão sem troca de nível', () => {
    expect(parseSync({ id: 'x', name: 'Bia', runs: ['playing'] })).toEqual({
      id: 'x', name: 'Bia', runs: ['playing'], levels: [],
    })
  })

  it('manda emojis sem atrapalhar o estado, e ignora os desconhecidos', () => {
    const message = { ...syncOf(ana), emote: 'poke' }
    expect(parseEmote(message)).toBe('poke')
    expect(parseSync(message)).toEqual(syncOf(ana))
    for (const bad of [null, 'poke', {}, { emote: 'x' }, { emote: 1 }]) expect(parseEmote(bad)).toBeNull()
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
