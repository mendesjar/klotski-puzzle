import { describe, expect, it } from 'vitest'
import { COLS, ROWS, trackFor, type Piece } from '../game/board'
import { meets } from '../game/goal'
import { solveNumbers } from '../game/numbers'
import { solve } from '../game/solver'
import { LESSONS } from './lessons'

describe.each(LESSONS)('aula $name', ({ steps }) => {
  it('dá para cumprir cada passo seguindo as dicas', () => {
    let pieces: Piece[] = []
    for (const { say, done, goal, build, limit, show, ...step } of steps) {
      pieces = step.pieces ?? pieces
      expect(pieces.length).toBeGreaterThan(0)
      expect(pieces.every((p) => p.x + p.w <= COLS && p.y + p.h <= ROWS)).toBe(true)
      // O balão é pequeno, menor ainda com o padrão ao lado.
      expect(say.length).toBeLessThanOrEqual(build ? 66 : 98)
      expect(done.length).toBeLessThanOrEqual(98)
      if (build) continue
      expect(meets(pieces, goal)).toBe(false)
      if (show) {
        const piece = pieces.find((p) => p.id === show.id)!
        expect(trackFor(piece, pieces).nodes).toContainEqual(show.to)
      }
      let moves = 0
      while (!meets(pieces, goal)) {
        const hint = 'numbers' in goal ? solveNumbers(pieces, goal.numbers) : solve(pieces, goal)
        expect(hint).not.toBeNull()
        const { from, to } = hint!
        pieces = pieces.map((p) => (p.x === from.x && p.y === from.y ? { ...p, ...to } : p))
        expect(++moves).toBeLessThan(60)
      }
      if (limit) expect(moves).toBeLessThan(limit)
    }
  })
})
