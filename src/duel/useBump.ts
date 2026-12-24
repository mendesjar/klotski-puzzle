import { useCallback, useEffect, useRef, useState } from 'react'
import type { Challenge } from '../game/challenge'
import { playBump, playFound, playNearby } from '../sound'
import { allowMotion, watchBumps } from './bumpSensor'
import type { Match, Miss } from './matcher'
import { openMeeting } from './meeting'

export interface BumpState {
  /** Aparelhos procurando, contando este; `null` enquanto conecta. */
  count: number | null
  /** Não está conseguindo conectar. */
  trouble: boolean
  /** Este aparelho tem sensor de movimento e pode usá-lo. */
  sensor: boolean
  /** Batida enviada, esperando a resposta. */
  waiting: boolean
  miss: Miss | null
  match: Match | null
}

const PULSE = 1500

/** Procura outro aparelho e forma a dupla quando os dois batem juntos. */
export function useBump() {
  const [state, setState] = useState<BumpState | null>(null)
  const session = useRef<{ hit: () => void; close: () => void } | null>(null)

  const stop = useCallback(() => {
    session.current?.close()
    session.current = null
    setState(null)
  }, [])

  useEffect(() => {
    // Em segundo plano o aparelho não sente nada e ainda atrapalharia os outros.
    const hide = () => document.hidden && session.current && stop()
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      session.current?.close()
      session.current = null
    }
  }, [stop])

  function start(level: Challenge) {
    session.current?.close()
    let closed = false
    let count: number | null = null
    let sensor: ReturnType<typeof watchBumps> | null = null
    const patch = (next: Partial<BumpState>) => !closed && setState((s) => s && { ...s, ...next })
    setState({ count, trouble: false, sensor: false, waiting: false, miss: null, match: null })

    const meeting = openMeeting(level, {
      onCount(next, trouble) {
        // O aviso da última batida só vale enquanto o grupo é o mesmo.
        const changed = next !== count
        count = next
        patch({ count, trouble, ...(changed && { miss: null }), ...(next === null && { waiting: false }) })
      },
      onVerdict(verdict) {
        if (closed) return
        if ('miss' in verdict) return patch({ waiting: false, miss: verdict.miss })
        playFound()
        patch({ waiting: false, miss: null, match: verdict.match })
        close()
      },
    })

    function hit() {
      // Sem mais ninguém ligado, não há com quem formar par.
      if (!count || count < 2 || !meeting.hit()) return
      playBump()
      patch({ waiting: true, miss: null })
    }

    // Vibra só quando há mais alguém procurando.
    const pulse = setInterval(() => {
      if (!count || count < 2) return
      sensor?.mute(playNearby())
    }, PULSE)

    function close() {
      if (closed) return
      closed = true
      clearInterval(pulse)
      sensor?.stop()
      meeting.close()
    }

    void allowMotion().then((allowed) => {
      if (allowed && !closed) sensor = watchBumps(hit, () => patch({ sensor: true }))
    })
    session.current = { hit, close }
  }

  return { state, start, stop, hit: () => session.current?.hit() }
}
