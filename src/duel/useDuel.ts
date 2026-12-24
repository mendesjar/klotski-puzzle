import { useCallback, useEffect, useState } from 'react'
import type { Difficulty } from '../game/solver'
import type { Move, RoomView, Seat } from './types'

const POLL_INTERVAL = 2000
const RETRY_INTERVAL = 1500
const LAST_ROOM = 'klotski:duel:last'
const seatKey = (code: string) => `klotski:duel:${code}`

/** O servidor respondeu recusando. Falhas de rede chegam como TypeError. */
class Refused extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, options: { token?: string; body?: object } = {}): Promise<T> {
  const response = await fetch(`/api/duel${path}`, {
    method: options.body ? 'POST' : 'GET',
    headers: options.token ? { Authorization: `Bearer ${options.token}` } : {},
    body: options.body && JSON.stringify(options.body),
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload)
    throw new Refused(response.status, payload?.error ?? 'O servidor de duelos não respondeu.')
  return payload
}

const messageOf = (error: unknown) =>
  error instanceof Refused ? error.message : 'Sem conexão com o servidor. Tentando de novo…'

/* O assento fica no navegador para o jogador poder fechar a página e voltar depois. */
function storage<T>(access: (s: Storage) => T): T | null {
  try {
    return access(localStorage)
  } catch {
    return null
  }
}

function savedSeat(code: string | null): Seat | null {
  const token = code && storage((s) => s.getItem(seatKey(code)))
  return token ? { code, token } : null
}

export const lastRoom = () => {
  const code = storage((s) => s.getItem(LAST_ROOM))
  return savedSeat(code) && code
}

const showInUrl = (code: string | null) =>
  history.replaceState(null, '', code ? `?sala=${code}` : location.pathname)

export function useDuel(initialCode: string | null) {
  const [seat, setSeat] = useState(() => savedSeat(initialCode))
  const [room, setRoom] = useState<RoomView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /** Guarda a visão mais nova; uma consulta lenta não desfaz uma ação recente. */
  const accept = useCallback((view: RoomView) => {
    setError(null)
    setRoom((current) =>
      current?.code === view.code && current.version > view.version ? current : view,
    )
  }, [])

  const fail = useCallback((reason: unknown, code?: string) => {
    setError(messageOf(reason))
    if (code && reason instanceof Refused && (reason.status === 404 || reason.status === 403)) {
      storage((s) => s.removeItem(seatKey(code)))
      showInUrl(null)
      setSeat(null)
      setRoom(null)
    }
  }, [])

  useEffect(() => {
    if (!seat) return
    let active = true
    const poll = () => {
      if (document.hidden) return
      request<RoomView>(`/${seat.code}`, { token: seat.token }).then(
        (view) => active && accept(view),
        (reason) => active && fail(reason, seat.code),
      )
    }
    poll()
    const timer = setInterval(poll, POLL_INTERVAL)
    document.addEventListener('visibilitychange', poll)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [seat, accept, fail])

  async function enter(path: string, body: object) {
    setBusy(true)
    try {
      const entry = await request<{ token: string; room: RoomView }>(path, { body })
      const { code } = entry.room
      storage((s) => {
        s.setItem(seatKey(code), entry.token)
        s.setItem(LAST_ROOM, code)
      })
      showInUrl(code)
      accept(entry.room)
      setSeat({ code, token: entry.token })
    } catch (reason) {
      fail(reason)
    } finally {
      setBusy(false)
    }
  }

  async function act(action: string, body: object = {}) {
    if (!seat) return
    setBusy(true)
    try {
      accept(await request<RoomView>(`/${seat.code}/${action}`, { token: seat.token, body }))
    } catch (reason) {
      fail(reason, seat.code)
    } finally {
      setBusy(false)
    }
  }

  function resume(code: string) {
    showInUrl(code)
    setError(null)
    setSeat(savedSeat(code))
  }

  /** A vitória não pode se perder numa queda de rede: insiste até o servidor responder. */
  async function finish(round: number, moves: Move[]) {
    if (!seat) return
    for (;;) {
      try {
        const body = { round, moves }
        return accept(await request<RoomView>(`/${seat.code}/finish`, { token: seat.token, body }))
      } catch (reason) {
        fail(reason, seat.code)
        if (reason instanceof Refused && reason.status < 500) return
        await new Promise((resolve) => setTimeout(resolve, RETRY_INTERVAL))
      }
    }
  }

  return {
    seat,
    room,
    error,
    busy,
    resume,
    finish,
    create: (name: string, difficulty: Difficulty) => enter('', { name, difficulty }),
    join(code: string, name: string) {
      const saved = savedSeat(code)
      return saved ? resume(code) : void enter(`/${encodeURIComponent(code)}/join`, { name })
    },
    start: () => act('start'),
    giveUp: (round: number) => act('give-up', { round }),
    next: (round: number, difficulty: Difficulty) => act('next', { round, difficulty }),
  }
}
