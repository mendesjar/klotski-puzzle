import { expect, it } from 'vitest'
import { fits } from './board'
import { generate, RANGES, solve, type Difficulty } from './solver'

/** Um arquivo de teste por dificuldade, para o vitest rodá-los em paralelo. */
export function checkGeneration(difficulty: Difficulty) {
  it(`gera fases ${difficulty} válidas`, () => {
    const [min, max] = RANGES[difficulty]
    for (let i = 0; i < 3; i++) {
      const { pieces, minMoves } = generate(difficulty)
      expect(minMoves).toBeGreaterThanOrEqual(min)
      expect(minMoves).toBeLessThanOrEqual(max)
      expect(pieces.reduce((area, p) => area + p.w * p.h, 0)).toBe(18)
      for (const p of pieces) expect(fits(p, pieces.filter((o) => o !== p))).toBe(true)
      expect(solve(pieces)?.remaining).toBe(minMoves)
    }
  }, 60_000)
}
