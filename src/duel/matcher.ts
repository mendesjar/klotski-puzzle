import type { Challenge } from '../game/challenge'
import { createCode, type Role } from './room'

export interface Match {
  code: string
  role: Role
}

/** `alone`: só um aparelho sentiu. `crowd`: mais de dois bateram juntos. */
export type Miss = 'alone' | 'crowd'

export type Verdict = { match: Match } | { miss: Miss }
type Answer = (verdict: Verdict) => void

/** Diferença máxima entre as duas batidas, já com o atraso da rede. */
export const HIT_WINDOW = 900

/** Junta as batidas que chegam dentro da mesma janela. Roda no servidor. */
export function createMatcher() {
  let hits = new Map<unknown, { level: Challenge; answer: Answer }>()

  function settle() {
    const group = [...hits.values()]
    hits = new Map()
    if (group.length !== 2) {
      for (const { answer } of group) answer({ miss: group.length < 2 ? 'alone' : 'crowd' })
      return
    }
    const code = createCode(group[0].level)
    group[0].answer({ match: { code, role: 'host' } })
    group[1].answer({ match: { code, role: 'guest' } })
  }

  return (who: unknown, level: Challenge, answer: Answer) => {
    if (hits.size === 0) setTimeout(settle, HIT_WINDOW)
    if (!hits.has(who)) hits.set(who, { level, answer })
  }
}
