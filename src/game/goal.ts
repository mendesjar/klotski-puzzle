import { COLS, GOAL, type Piece, type Point } from './board'

/** O que falta fazer no tabuleiro. As aulas usam objetivos menores que a fase inteira. */
export type Goal =
  /** Uma peça deste formato nesta casa. */
  | { place: Point & { w: number; h: number } }
  /** Estas casas livres. */
  | { clear: Point[] }
  /** Cada número na sua casa, contada da esquerda para a direita, de cima para baixo. */
  | { numbers: Record<number, number> }

export const EXIT: Goal = { place: { ...GOAL, w: 2, h: 2 } }

const covers = (p: Piece, { x, y }: Point) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h

export function meets(pieces: Piece[], goal: Goal): boolean {
  if ('place' in goal) {
    const { x, y, w, h } = goal.place
    return pieces.some((p) => p.x === x && p.y === y && p.w === w && p.h === h)
  }
  if ('clear' in goal) return goal.clear.every((cell) => !pieces.some((p) => covers(p, cell)))
  return pieces.every((p) => {
    const cell = p.number === undefined ? undefined : goal.numbers[p.number]
    return cell === undefined || cell === p.y * COLS + p.x
  })
}
