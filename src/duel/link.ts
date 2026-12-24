import type { DataConnection, Peer } from 'peerjs'
import type { EmoteId } from './emotes'
import type { Role, Sync } from './room'

const TICK = 4000
const DIAL_TIMEOUT = 12_000
const SILENCE_LIMIT = 14_000
const MAX_BACKOFF = 60_000
const FULL = 'full'

const hostId = (code: string) => `klotski-duel-${code}`

interface Handlers {
  /** O que contar ao outro lado. */
  outgoing: () => Sync
  /** Devolve `false` para recusar quem mandou a mensagem. */
  receive: (data: unknown) => boolean
  onStatus: (connected: boolean) => void
  onFull: () => void
}

/**
 * Mantém os dois navegadores ligados por WebRTC. O servidor público do PeerJS só
 * os apresenta. Um pulso periódico reenvia o estado, percebe quedas e religa,
 * então qualquer um pode fechar a página e voltar quando quiser.
 */
export function openLink(code: string, role: Role, { outgoing, receive, onStatus, onFull }: Handlers) {
  let stopped = false
  let peer: Peer | null = null
  let connection: DataConnection | null = null
  let dialedAt = 0
  let heardAt = 0
  let lingering = false
  let failures = 0
  let retryAt = 0

  function lose() {
    connection?.close()
    connection = null
    dialedAt = 0
    onStatus(false)
  }

  function listen(candidate: DataConnection) {
    candidate.on('open', () => {
      if (role === 'guest') void candidate.send(outgoing())
    })
    candidate.on('data', (data) => {
      if (stopped) return
      if (role === 'guest' && data === FULL) return onFull()
      if (!receive(data)) {
        void candidate.send(FULL)
        setTimeout(() => candidate.close(), 1000)
        return
      }
      heardAt = Date.now()
      if (connection === candidate) return
      connection?.close()
      connection = candidate
      onStatus(true)
      if (role === 'host') void candidate.send(outgoing())
    })
    candidate.on('close', () => {
      if (connection === candidate) lose()
    })
  }

  async function register() {
    const { Peer } = await import('peerjs')
    if (stopped || peer) return
    const current = role === 'host' ? new Peer(hostId(code)) : new Peer()
    peer = current
    current.on('open', () => {
      failures = 0
      if (role === 'guest') dial()
    })
    current.on('connection', listen)
    current.on('error', ({ type }) => {
      // Quem criou a sala está com a página fechada: tenta de novo no próximo pulso.
      if (type === 'peer-unavailable') dialedAt = 0
      // Com os dois já ligados, o servidor pode cair sem fazer falta.
      else if (peer === current && !connection) {
        peer = null
        current.destroy()
        // Insistir sem pausa faz o servidor público bloquear a rede inteira.
        retryAt = Date.now() + Math.min(TICK * 2 ** failures++, MAX_BACKOFF) - TICK
      }
    })
  }

  function dial() {
    if (!peer?.open || connection || Date.now() - dialedAt < DIAL_TIMEOUT) return
    dialedAt = Date.now()
    listen(peer.connect(hostId(code), { reliable: true }))
  }

  function pulse() {
    if (connection && Date.now() - heardAt > SILENCE_LIMIT) lose()
    if (connection) void connection.send(outgoing())
    if (!peer && Date.now() < retryAt) return
    if (!peer) register().catch(() => {}) // Sem internet: o próximo pulso tenta outra vez.
    else if (peer.disconnected && !peer.destroyed) {
      if (!connection) peer.reconnect()
    }
    else if (role === 'guest') dial()
  }

  // Avisa a saída na hora; se a página voltar do cache, o pulso religa.
  const leave = () => {
    if (connection) lose()
  }
  window.addEventListener('pagehide', leave)

  const first = setTimeout(pulse)
  const timer = setInterval(pulse, TICK)
  return {
    /** Conta uma mudança sem esperar o próximo pulso. */
    announce: () => void connection?.send(outgoing()),
    /** O emoji vai de carona num estado completo, que toda versão do jogo aceita. */
    emote: (emote: EmoteId) => void connection?.send({ ...outgoing(), emote }),
    /** Despedida: o fechamento seguinte espera o recado chegar. */
    farewell(message: Sync) {
      if (!connection) return
      void connection.send(message)
      lingering = true
    },
    close() {
      stopped = true
      window.removeEventListener('pagehide', leave)
      clearTimeout(first)
      clearInterval(timer)
      if (lingering) setTimeout(() => peer?.destroy(), 1000)
      else peer?.destroy()
    },
  }
}
