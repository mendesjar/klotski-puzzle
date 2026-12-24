import { DurableObject } from 'cloudflare:workers'
import { createMatcher } from '../src/duel/matcher'
import { MAX_MESSAGE, PING, PONG, REPLACED } from '../src/duel/protocol'
import { isCode } from '../src/duel/room'
import { isChallenge } from '../src/game/challenge'

/*
 * Servidor dos duelos. Só repassa recados: as regras e o placar continuam nos
 * navegadores, e nada é guardado aqui.
 */

interface Env {
  ROOM: DurableObjectNamespace<Room>
  MEETING: DurableObjectNamespace<Meeting>
}

/** O site, as prévias dele na Vercel e o desenvolvimento local. */
const ORIGINS = /^(https:\/\/klotski-puzzle(-[a-z0-9-]+)?\.vercel\.app|http:\/\/localhost(:\d+)?)$/
const MAX_GUESTS = 10
const MAX_SEEKERS = 100
const TICK = 3000
const SILENCE_LIMIT = 10_000

function accept(open: (server: WebSocket) => void) {
  const { 0: client, 1: server } = new WebSocketPair()
  open(server)
  return new Response(null, { status: 101, webSocket: client })
}

function send(socket: WebSocket, message: object) {
  try {
    socket.send(JSON.stringify(message))
  } catch {
    // Fechou neste instante.
  }
}

function parse(message: unknown): Record<string, unknown> | null {
  if (typeof message !== 'string' || message.length > MAX_MESSAGE) return null
  try {
    const data: unknown = JSON.parse(message)
    return typeof data === 'object' ? (data as Record<string, unknown> | null) : null
  } catch {
    return null
  }
}

/**
 * Uma sala. O convidado fala só com o anfitrião, e o anfitrião diz com qual
 * convidado quer falar: é ele quem decide de quem é a vaga.
 */
export class Room extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Responde ao pulso sem acordar a sala, o que não consome a cota.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
  }

  private others(tag: string, self?: WebSocket) {
    return this.ctx
      .getWebSockets(tag)
      .filter((socket) => socket !== self && socket.readyState === WebSocket.OPEN)
  }

  async fetch(request: Request) {
    const { searchParams } = new URL(request.url)
    const host = searchParams.get('role') === 'host'
    const id = searchParams.get('id') ?? ''
    if (!/^[a-z0-9]{1,64}$/.test(id)) return new Response(null, { status: 400 })
    const seat = host ? 'host' : `guest:${id}`
    const previous = this.others(seat)
    if (!host && !previous.length && this.others('guest').length >= MAX_GUESTS)
      return new Response(null, { status: 429 })
    return accept((server) => {
      // O mesmo jogador voltou, ou abriu outra aba: vale a conexão mais nova.
      for (const socket of previous) socket.close(REPLACED, 'replaced')
      this.ctx.acceptWebSocket(server, host ? ['host'] : ['guest', seat])
      server.serializeAttachment(host ? null : id)
      if (host) for (const guest of this.others('guest')) send(guest, { joined: true })
    })
  }

  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    const { to, data } = parse(message) ?? {}
    if (data === undefined) return
    const from: string | null = socket.deserializeAttachment()
    if (from !== null) for (const host of this.others('host')) send(host, { from, data })
    else if (typeof to === 'string') for (const guest of this.others(`guest:${to}`)) send(guest, { data })
  }

  webSocketClose(socket: WebSocket) {
    const id: string | null = socket.deserializeAttachment()
    if (this.others(id === null ? 'host' : `guest:${id}`, socket).length) return
    if (id === null) for (const guest of this.others('guest')) send(guest, { gone: true })
    else for (const host of this.others('host')) send(host, { from: id, gone: true })
  }

  webSocketError(socket: WebSocket) {
    this.webSocketClose(socket)
  }
}

/** Ponto de encontro único: junta os dois aparelhos que batem no mesmo instante. */
export class Meeting extends DurableObject<Env> {
  /** Quem está procurando e quando deu sinal pela última vez. */
  private seekers = new Map<WebSocket, number>()
  private collect = createMatcher()
  private timer: ReturnType<typeof setInterval> | null = null

  async fetch() {
    if (this.seekers.size >= MAX_SEEKERS) return new Response(null, { status: 429 })
    return accept((server) => {
      server.accept()
      server.addEventListener('message', ({ data }) => {
        if (!this.seekers.has(server)) return
        this.seekers.set(server, Date.now())
        if (data === PING) return server.send(PONG)
        const level = parse(data)?.hit
        if (isChallenge(level)) this.collect(server, level, (verdict) => send(server, verdict))
      })
      server.addEventListener('close', () => this.drop(server))
      server.addEventListener('error', () => this.drop(server))
      this.seekers.set(server, Date.now())
      this.timer ??= setInterval(() => this.sweep(), TICK)
      this.tell()
    })
  }

  private tell() {
    for (const seeker of this.seekers.keys()) send(seeker, { count: this.seekers.size })
  }

  private drop(seeker: WebSocket) {
    if (!this.seekers.delete(seeker)) return
    try {
      seeker.close()
    } catch {
      // Já estava fechada.
    }
    if (!this.seekers.size) {
      if (this.timer !== null) clearInterval(this.timer)
      this.timer = null
    }
    this.tell()
  }

  /** Tira quem sumiu sem se despedir, como um celular que perdeu o sinal. */
  private sweep() {
    for (const [seeker, heardAt] of [...this.seekers])
      if (Date.now() - heardAt > SILENCE_LIMIT) this.drop(seeker)
  }
}

export default {
  async fetch(request, env) {
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('Servidor de duelos do Klotski.', { status: 426 })
    if (!ORIGINS.test(request.headers.get('Origin') ?? '')) return new Response(null, { status: 403 })
    const [, place, code] = new URL(request.url).pathname.split('/')
    if (place === 'meeting') return env.MEETING.getByName('meeting').fetch(request)
    if (place === 'room' && code && isCode(code)) return env.ROOM.getByName(code).fetch(request)
    return new Response(null, { status: 404 })
  },
} satisfies ExportedHandler<Env>
