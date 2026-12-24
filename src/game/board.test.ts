import { describe, expect, it } from 'vitest'
import {
  magnetSlot,
  matchesPattern,
  packTray,
  pushedBy,
  slideAlong,
  trackFor,
  type Kind,
  type Piece,
} from './board'
import { solve } from './solver'

const piece = (id: string, kind: Kind, x: number, y: number, w = 1, h = 1): Piece => ({
  id, kind, x, y, w, h,
})

// "Hua Rong Dao", a disposição clássica: solução mínima conhecida de 81 movimentos.
const classic = [
  piece('a', 'domino', 0, 0, 1, 2),
  piece('hero', 'hero', 1, 0, 2, 2),
  piece('b', 'domino', 3, 0, 1, 2),
  piece('c', 'domino', 0, 2, 1, 2),
  piece('d', 'domino', 1, 2, 2, 1),
  piece('e', 'domino', 3, 2, 1, 2),
  piece('f', 'small', 1, 3),
  piece('g', 'small', 2, 3),
  piece('h', 'small', 0, 4),
  piece('i', 'small', 3, 4),
]

describe('resolvedor', () => {
  it('resolve o Klotski clássico em 81 movimentos', () => {
    expect(solve(classic)?.remaining).toBe(81)
  })
})

describe('tabuleiro', () => {
  it('só desliza por casas livres', () => {
    const track = trackFor(classic[6], classic)
    expect(track.nodes).toHaveLength(3)
    // A principal só desce empurrando a dupla e as duas pequenas abaixo dela.
    const down = trackFor(classic[1], classic)
    expect(down.nodes).toEqual([{ x: 1, y: 0 }, { x: 1, y: 1 }])
    expect(pushedBy(down, classic[1], { x: 1, y: 1 }).map((p) => [p.id, p.x, p.y])).toEqual([
      ['f', 1, 4],
      ['g', 2, 4],
      ['d', 1, 3],
    ])
    // Puxar para cima, contra a peça horizontal, não move nada.
    expect(slideAlong(track, { x: 1, y: 0 })).toEqual({ x: 1, y: 3 })
    expect(slideAlong(track, { x: 1, y: 9 })).toEqual({ x: 1, y: 4 })
  })

  it('o ímã puxa para a casa livre próxima e ignora as ocupadas', () => {
    const p = piece('z', 'small', 1.3, 4.2)
    expect(magnetSlot(p, classic)).toEqual({ x: 1, y: 4 })
    expect(magnetSlot({ ...p, x: 1, y: 2.9 }, classic)).toBeNull()
    expect(magnetSlot({ ...p, x: 6 }, classic)).toBeNull()
  })

  it('aceita peças do mesmo formato trocadas no padrão', () => {
    const swapped = classic.map((p) =>
      p.id === 'f' ? { ...p, x: 2 } : p.id === 'g' ? { ...p, x: 1 } : p,
    )
    expect(matchesPattern(swapped, classic)).toBe(true)
    expect(matchesPattern(classic.slice(1), classic)).toBe(false)
  })

  it('a bandeja comporta qualquer combinação de rotações', () => {
    for (let dominoes = 3; dominoes <= 5; dominoes++) {
      for (let mask = 0; mask < 2 ** dominoes; mask++) {
        const set = [piece('hero', 'hero', 0, 0, 2, 2)]
        for (let i = 0; i < dominoes; i++)
          set.push((mask >> i) & 1 ? piece(`d${i}`, 'domino', 0, 0, 2, 1) : piece(`d${i}`, 'domino', 0, 0, 1, 2))
        for (let i = 0; i < 14 - 2 * dominoes; i++) set.push(piece(`s${i}`, 'small', 0, 0))
        expect(packTray(set, 8).rows).toBeLessThanOrEqual(3)
        expect(packTray(set, 4).rows).toBeLessThanOrEqual(6)
      }
    }
  })
})

describe('empurrar', () => {
  // Um corredor na linha 2, como no jogo: sem espaço para dar a volta.
  const walls = [piece('w1', 'domino', 0, 0, 4, 2), piece('w2', 'domino', 0, 3, 4, 2)]
  const at = (pieces: Piece[]) => pieces.map((p) => [p.id, p.x, p.y])

  it('leva a peça ao lado até acabar o espaço', () => {
    const row = [...walls, piece('a', 'small', 0, 2), piece('b', 'small', 1, 2)]
    const track = trackFor(row[2], row)
    expect(track.nodes).toContainEqual({ x: 2, y: 2 })
    expect(track.nodes).not.toContainEqual({ x: 3, y: 2 })
    expect(at(pushedBy(track, row[2], { x: 1.5, y: 2 }))).toEqual([['b', 2.5, 2]])
  })

  it('só começa a empurrar quando encosta', () => {
    const row = [...walls, piece('a', 'small', 0, 2), piece('b', 'small', 2, 2)]
    const track = trackFor(row[2], row)
    expect(pushedBy(track, row[2], { x: 1, y: 2 })).toEqual([])
    expect(at(pushedBy(track, row[2], { x: 2, y: 2 }))).toEqual([['b', 3, 2]])
  })

  it('em tabuleiro aberto, empurra em linha reta até o fim', () => {
    const open = [piece('a', 'small', 0, 2), piece('b', 'small', 1, 2)]
    const track = trackFor(open[0], open)
    expect(track.nodes.filter((n) => n.x === 2 && n.y === 2)).toHaveLength(1)
    expect(at(pushedBy(track, open[0], { x: 2, y: 2 }))).toEqual([['b', 3, 2]])
    expect(pushedBy(track, open[0], { x: 3, y: 1 })).toEqual([])
  })

  it('não empurra contra a parede', () => {
    const row = [...walls, piece('a', 'small', 2, 2), piece('b', 'small', 3, 2)]
    expect(trackFor(row[2], row).nodes).not.toContainEqual({ x: 3, y: 2 })
  })
})
