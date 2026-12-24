import type { Piece } from './board'
import type { Difficulty, Hint, Stage } from './solver'
import type { Request } from './solver.worker'

const worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' })
const pending = new Map<number, (result: unknown) => void>()
let nextId = 0

worker.onmessage = ({ data }: MessageEvent<{ id: number; result: unknown }>) => {
  pending.get(data.id)?.(data.result)
  pending.delete(data.id)
}

function ask<T>(request: Request) {
  return new Promise<T>((resolve) => {
    const id = nextId++
    pending.set(id, resolve as (result: unknown) => void)
    worker.postMessage({ ...request, id })
  })
}

export const generateStage = (difficulty: Difficulty, seed?: string) =>
  ask<Stage>({ type: 'generate', difficulty, seed })

export const findHint = (pieces: Piece[]) => ask<Hint | null>({ type: 'solve', pieces })
