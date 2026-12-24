import { PING, PONG, REPLACED } from './protocol'

const SERVER = import.meta.env.VITE_DUEL_SERVER
const TICK = 3000
const SILENCE_LIMIT = 8000
const MAX_BACKOFF = 20_000

interface Handlers {
  onOpen?: () => void
  onData: (data: Record<string, unknown>) => void
  /** Caiu ou não conseguiu abrir. `failures` conta as tentativas seguidas sem sucesso. */
  onDown: (failures: number) => void
}

/** Conexão com o servidor de duelos (server/worker.ts) que se refaz sozinha. */
export function openSocket(path: () => string, { onOpen, onData, onDown }: Handlers) {
  let stopped = false
  let socket: WebSocket | null = null
  let failures = 0
  /** Quando saiu o primeiro sinal ainda sem resposta. */
  let askedAt: number | null = null
  let retry: ReturnType<typeof setTimeout> | undefined

  function dial() {
    clearTimeout(retry)
    if (stopped || socket) return
    const current = new WebSocket(SERVER + path())
    socket = current
    askedAt = Date.now()
    current.onopen = () => {
      if (socket !== current) return
      failures = 0
      askedAt = null
      onOpen?.()
    }
    current.onmessage = ({ data }) => {
      if (socket !== current) return
      askedAt = null
      if (data !== PONG) onData(JSON.parse(data))
    }
    current.onclose = ({ code }) => {
      if (socket !== current) return
      hangUp()
      // Outra aba assumiu o lugar: disputar derrubaria as duas sem parar.
      if (code !== REPLACED) redial()
    }
  }

  function hangUp() {
    const old = socket
    socket = null
    old?.close()
    if (old && !stopped) onDown(++failures)
  }

  function redial() {
    clearTimeout(retry)
    const delay = Math.min(500 * 2 ** failures, MAX_BACKOFF)
    retry = setTimeout(dial, delay * (0.75 + Math.random() / 2))
  }

  function pulse() {
    if (!socket) return
    if (askedAt !== null && Date.now() - askedAt > SILENCE_LIMIT) {
      hangUp()
      redial()
    } else if (socket.readyState === WebSocket.OPEN) {
      askedAt ??= Date.now()
      socket.send(PING)
    }
  }

  // Ao voltar para a página ou recuperar o sinal, não espera a próxima tentativa.
  const wake = () => document.hidden || dial()
  // Avisa a saída na hora, sem esperar o silêncio.
  window.addEventListener('pagehide', hangUp)
  window.addEventListener('pageshow', wake)
  window.addEventListener('online', wake)
  document.addEventListener('visibilitychange', wake)
  const first = setTimeout(dial)
  const timer = setInterval(pulse, TICK)

  return {
    /** Devolve `false` se não há conexão. */
    send(message: object) {
      if (socket?.readyState !== WebSocket.OPEN) return false
      socket.send(JSON.stringify(message))
      return true
    },
    /** O que já foi enviado ainda chega antes de fechar. */
    close() {
      stopped = true
      window.removeEventListener('pagehide', hangUp)
      window.removeEventListener('pageshow', wake)
      window.removeEventListener('online', wake)
      document.removeEventListener('visibilitychange', wake)
      clearTimeout(first)
      clearTimeout(retry)
      clearInterval(timer)
      hangUp()
    },
  }
}
