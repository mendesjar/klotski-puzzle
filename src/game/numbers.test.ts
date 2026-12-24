import { expect, it } from 'vitest'
import { isSolved, pushedBy, trackFor, type Piece } from './board'
import { generateNumbers } from './numbers'
import type { Difficulty } from './solver'

const LEVELS: Difficulty[] = ['easy', 'medium', 'hard']
const base = generateNumbers('easy').pieces.filter((p) => p.fixed)
const ordered: Piece[] = [...Array.from({ length: 15 }, (_, i): Piece => ({
  id: `n${i + 1}`, kind: 'domino', number: i + 1, x: i % 4, y: Math.floor(i / 4), w: 1, h: 1,
})), ...base]

/** Regra clássica: inversões mais a linha da casa vazia dizem se há solução. */
function solvable(pieces: Piece[]) {
  const cells = [...pieces].sort((a, b) => a.y * 4 + a.x - (b.y * 4 + b.x))
  const list = cells.map((p) => p.number!)
  const inversions = list.reduce((sum, n, i) => sum + list.slice(i + 1).filter((m) => m < n).length, 0)
  const used = new Set(pieces.map((p) => p.y * 4 + p.x))
  const emptyRow = Math.floor([...Array(16).keys()].find((cell) => !used.has(cell))! / 4)
  return (inversions + emptyRow) % 2 === 1
}

it('sorteia sempre 15 números com solução e fora de ordem', () => {
  for (const level of LEVELS)
    for (let i = 0; i < 100; i++) {
      const all = generateNumbers(level).pieces
      expect(all.filter((p) => p.fixed).map((p) => [p.x, p.y, p.w])).toEqual([[0, 4, 2], [2, 4, 2]])
      const pieces = all.filter((p) => p.number)
      expect(new Set(pieces.map((p) => p.number)).size).toBe(15)
      expect(new Set(pieces.map((p) => `${p.x},${p.y}`)).size).toBe(15)
      expect(solvable(pieces)).toBe(true)
      expect(isSolved(pieces)).toBe(false)
    }
})

it('a mesma semente dá a mesma fase', () => {
  expect(generateNumbers('hard', 'C-1')).toEqual(generateNumbers('hard', 'C-1'))
  expect(generateNumbers('hard', 'C-1')).not.toEqual(generateNumbers('hard', 'C-2'))
})

it('reconhece a ordem de 1 a 15', () => {
  expect(isSolved(ordered)).toBe(true)
  expect(isSolved(ordered.map((p) => (p.number === 15 ? { ...p, x: 3 } : p)))).toBe(false)
})

it('empurra a fileira até a casa vazia, sem mexer nas peças presas', () => {
  const track = trackFor(ordered[12], ordered)
  expect(track.nodes).toEqual([{ x: 0, y: 3 }, { x: 1, y: 3 }])
  expect(pushedBy(track, ordered[12], { x: 1, y: 3 }).map((p) => [p.number, p.x])).toEqual([[15, 3], [14, 2]])
  expect(trackFor(ordered[0], ordered).nodes).toHaveLength(1)
  expect(trackFor(base[0], ordered).nodes).toHaveLength(1)
  // Com a casa de cima vazia, a de baixo está presa e não cede.
  const above = ordered.filter((p) => p.number !== 9)
  expect(trackFor(ordered[12], above).nodes).not.toContainEqual({ x: 0, y: 4 })
})
