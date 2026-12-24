import type { Challenge } from '../game/challenge'
import type { Verdict } from './matcher'
import { isCode } from './room'
import { openSocket } from './socket'

function parseVerdict({ miss, match }: Record<string, unknown>): Verdict | null {
  if (miss === 'alone' || miss === 'crowd') return { miss }
  if (typeof match !== 'object' || match === null) return null
  const { code, role } = match as Record<string, unknown>
  if (typeof code !== 'string' || !isCode(code) || (role !== 'host' && role !== 'guest')) return null
  return { match: { code, role } }
}

interface Handlers {
  /** Aparelhos procurando agora, contando este; `null` enquanto conecta. */
  onCount: (count: number | null, trouble: boolean) => void
  onVerdict: (verdict: Verdict) => void
}

/** Entra no ponto de encontro, onde o servidor junta quem bate no mesmo instante. */
export function openMeeting(level: Challenge, { onCount, onVerdict }: Handlers) {
  const socket = openSocket(() => '/meeting', {
    onDown: (failures) => onCount(null, failures > 1),
    onData(data) {
      if (typeof data.count === 'number') return onCount(data.count, false)
      const verdict = parseVerdict(data)
      if (verdict) onVerdict(verdict)
    },
  })
  return {
    /** Avisa que este aparelho sentiu a batida. Devolve `false` se não há conexão. */
    hit: () => socket.send({ hit: level }),
    close: socket.close,
  }
}
