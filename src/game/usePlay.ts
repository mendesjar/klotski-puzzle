import { useCallback, useState } from 'react'
import { playSnap } from '../sound'
import type { Block } from '../ui/Board'
import { fits, isSolved, type Piece, type Point } from './board'

interface Move {
  id: string
  from: Point
  to: Point
  /** Peças movidas no mesmo arrasto se desfazem juntas. */
  drag: number
}

export const toBoard = (pieces: Piece[]): Block[] => pieces.map((p) => ({ ...p, placed: true }))

/** Peças soltas na bandeja, duplas em pé: girar faz parte da montagem. */
export const toTray = (pieces: Piece[]): Block[] =>
  pieces.map((p) => ({ ...p, w: Math.min(p.w, p.h), h: Math.max(p.w, p.h), placed: false }))

/** Gira uma dupla durante a montagem. `spot` nulo a devolve à bandeja. */
export function turn(blocks: Block[], id: string): { piece: Piece; spot: Point | null } | null {
  const block = blocks.find((b) => b.id === id)!
  if (block.kind !== 'domino') return null
  const piece = { ...block, w: block.h, h: block.w }
  const others = blocks.filter((b) => b.placed && b.id !== id)
  // Gira no lugar; se não couber, tenta a casa ao lado; em último caso, volta à bandeja.
  const spots = block.placed ? [piece, { ...piece, x: piece.x - 1 }, { ...piece, y: piece.y - 1 }] : []
  return { piece, spot: spots.find((spot) => fits(spot, others)) ?? null }
}

/** Peças no tabuleiro e a sequência de movimentos feita até aqui. */
export function usePlay(initial: Block[] = [], done: (pieces: Piece[]) => boolean = isSolved) {
  const [blocks, setBlocks] = useState(initial)
  const [moves, setMoves] = useState<Move[]>([])

  const reset = useCallback((next: Block[]) => {
    setBlocks(next)
    setMoves([])
  }, [])

  /**
   * Desliza a peça e as que ela empurrou, da mais à frente para a mais atrás. Cada
   * uma conta como um movimento. Se isso cumprir o objetivo, devolve o total.
   */
  function slide(id: string, to: Point, pushed: Piece[] = []): number | null {
    const block = blocks.find((b) => b.id === id)!
    if (block.x === to.x && block.y === to.y) return null
    const targets = new Map<string, Point>([...pushed.map((p) => [p.id, p] as const), [id, to]])
    const next = blocks.map((b) => {
      const target = targets.get(b.id)
      return target ? { ...b, x: target.x, y: target.y } : b
    })
    // Mexer de novo nas mesmas peças continua o mesmo movimento, como na contagem clássica.
    const nextMoves = [...moves]
    const origins = new Map<string, Point>()
    while (nextMoves.length && targets.has(nextMoves.at(-1)!.id)) {
      const last = nextMoves.pop()!
      origins.set(last.id, last.from)
    }
    const drag = (moves.at(-1)?.drag ?? 0) + 1
    for (const [moved, target] of targets) {
      const { x, y } = origins.get(moved) ?? blocks.find((b) => b.id === moved)!
      if (x !== target.x || y !== target.y)
        nextMoves.push({ id: moved, from: { x, y }, to: { x: target.x, y: target.y }, drag })
    }
    setBlocks(next)
    setMoves(nextMoves)
    return done(next) ? nextMoves.length : null
  }

  function undo() {
    const last = moves.at(-1)
    if (!last) return
    playSnap()
    const undone = moves.filter((m) => m.drag === last.drag)
    setBlocks(blocks.map((b) => ({ ...b, ...undone.find((m) => m.id === b.id)?.from })))
    setMoves(moves.filter((m) => m.drag !== last.drag))
  }

  return { blocks, setBlocks, moves, reset, slide, undo }
}
