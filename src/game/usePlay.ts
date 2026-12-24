import { useCallback, useState } from 'react'
import { playSnap } from '../sound'
import type { Block } from '../ui/Board'
import { isSolved, type Piece, type Point } from './board'

interface Move {
  id: string
  from: Point
  to: Point
}

export const toBoard = (pieces: Piece[]): Block[] => pieces.map((p) => ({ ...p, placed: true }))

/** Peças no tabuleiro e a sequência de movimentos feita até aqui. */
export function usePlay(initial: Block[] = []) {
  const [blocks, setBlocks] = useState(initial)
  const [moves, setMoves] = useState<Move[]>([])

  const reset = useCallback((next: Block[]) => {
    setBlocks(next)
    setMoves([])
  }, [])

  /** Desliza a peça. Se isso resolver a fase, devolve o total de movimentos. */
  function slide(id: string, to: Point): number | null {
    const block = blocks.find((b) => b.id === id)!
    if (block.x === to.x && block.y === to.y) return null
    const next = blocks.map((b) => (b.id === id ? { ...b, ...to } : b))
    // Mexer de novo na mesma peça continua o mesmo movimento, como na contagem clássica.
    const last = moves.at(-1)
    const continues = last?.id === id
    const from = continues ? last.from : { x: block.x, y: block.y }
    const nextMoves = continues ? moves.slice(0, -1) : [...moves]
    if (from.x !== to.x || from.y !== to.y) nextMoves.push({ id, from, to })
    setBlocks(next)
    setMoves(nextMoves)
    return isSolved(next) ? nextMoves.length : null
  }

  function undo() {
    const last = moves.at(-1)
    if (!last) return
    playSnap()
    setBlocks(blocks.map((b) => (b.id === last.id ? { ...b, ...last.from } : b)))
    setMoves(moves.slice(0, -1))
  }

  return { blocks, setBlocks, moves, reset, slide, undo }
}
