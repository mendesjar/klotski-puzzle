import type { Piece } from '../game/board'
import type { Block } from '../ui/Board'
import { LESSONS, type Lesson } from './lessons'

/** Onde o jogador parou numa aula. */
export interface Progress {
  step: number
  /** Peças no começo do passo, para recomeçar. */
  start: Piece[]
  /** Peças como ficaram; ausente se ainda não mexeu. */
  blocks?: Block[]
}

const keyOf = (lesson: Lesson) => `klotski:lesson:${lesson.id}`

export function loadProgress(lesson: Lesson): Progress | null {
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(lesson)) ?? 'null') as Progress | null
    return saved && lesson.steps[saved.step] && Array.isArray(saved.start) ? saved : null
  } catch {
    return null
  }
}

/** `null` esquece: a aula recomeça do primeiro passo. */
export function saveProgress(lesson: Lesson, progress: Progress | null) {
  try {
    if (progress) localStorage.setItem(keyOf(lesson), JSON.stringify(progress))
    else localStorage.removeItem(keyOf(lesson))
  } catch {
    // Armazenamento bloqueado ou cheio: a aula segue, só não lembra onde parou.
  }
}

/** Passo em que cada aula parou, na ordem de LESSONS; 0 se não começou. */
export const savedSteps = () => LESSONS.map((lesson) => loadProgress(lesson)?.step ?? 0)
