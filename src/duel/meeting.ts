import type { DataConnection, Peer } from 'peerjs'
import { RANGES, type Difficulty } from '../game/solver'
import { createCode, isCode, type Role } from './room'

/*
 * Ponto de encontro sem servidor próprio: quem chega primeiro assume um dos
 * endereços conhecidos no PeerJS e vira o anfitrião. Os demais se ligam a ele e
 * avisam cada batida; o anfitrião junta os dois que bateram no mesmo instante.
 *
 * O PeerJS segura por um bom tempo o endereço de quem saiu. Por isso há vários, e
 * quem procura chama todos de uma vez: só um anfitrião vivo atende. Ele também
 * limita quantas conexões cada rede abre, então a linha de cada aparelho é
 * reaproveitada entre uma tentativa e outra.
 */

export interface Match {
  code: string
  role: Role
}

/** `alone`: só um aparelho sentiu. `crowd`: mais de dois bateram juntos. */
export type Miss = 'alone' | 'crowd'

type Verdict = { match: Match } | { miss: Miss }
type Answer = (verdict: Verdict) => void

/** Diferença máxima entre as duas batidas, já com o atraso da rede. */
export const HIT_WINDOW = 900
const MAX_GUESTS = 30
const TICK = 2000
const SILENCE_LIMIT = 7000
/** Espera por um anfitrião antes de assumir o papel. */
const SCAN_TIMEOUT = 2500
/** Tempo para os últimos recados saírem antes de fechar a conexão. */
const BYE_DELAY = 500
const SLOTS = 8
/** Intervalo em que um anfitrião confere se há outro. */
const RESCAN = 5000
/** Por quanto tempo evitar um endereço que estava ocupado. */
const BUSY_TIME = 60_000
/** Por quanto tempo guardar a linha para a próxima tentativa. */
const KEEP_TIME = 120_000
const MAX_BACKOFF = 20_000

const hubId = (slot: number) => `klotski-meeting-v1-${slot}`

/** Junta as batidas que chegam dentro da mesma janela. */
export function createMatcher() {
  let hits = new Map<unknown, { level: Difficulty; answer: Answer }>()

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

  return (who: unknown, level: Difficulty, answer: Answer) => {
    if (hits.size === 0) setTimeout(settle, HIT_WINDOW)
    if (!hits.has(who)) hits.set(who, { level, answer })
  }
}

const field = (data: unknown, name: string): unknown =>
  typeof data === 'object' && data !== null ? (data as Record<string, unknown>)[name] : undefined

function parseVerdict(data: unknown): Verdict | null {
  const miss = field(data, 'miss')
  if (miss === 'alone' || miss === 'crowd') return { miss }
  const match = field(data, 'match')
  const code = field(match, 'code')
  const role = field(match, 'role')
  if (typeof code !== 'string' || !isCode(code) || (role !== 'host' && role !== 'guest')) return null
  return { match: { code, role } }
}

interface Handlers {
  /** Aparelhos procurando agora, contando este; `null` enquanto conecta. */
  onCount: (count: number | null, trouble: boolean) => void
  onVerdict: Answer
}

/** Registro deste aparelho no PeerJS. */
interface Line {
  peer: Peer
  /** Endereço conhecido que ocupa, se for o caso. */
  slot: number | null
  onCall: (caller: DataConnection) => void
  onFail: () => void
}

const refuse = (caller: DataConnection) => caller.close()
const busyUntil = new Map<number, number>()
let kept: { line: Line; timer: ReturnType<typeof setTimeout> } | null = null

function keep(line: Line) {
  line.onCall = refuse
  line.onFail = () => {}
  kept?.line.peer.destroy()
  clearTimeout(kept?.timer)
  kept = { line, timer: setTimeout(() => line.peer.destroy(), KEEP_TIME) }
}

function takeKept() {
  const line = kept?.line
  clearTimeout(kept?.timer)
  kept = null
  return line?.peer.open ? line : null
}

async function openLine(slot: number | null): Promise<Line> {
  const { Peer } = await import('peerjs')
  return new Promise((resolve, reject) => {
    const peer = slot === null ? new Peer() : new Peer(hubId(slot))
    const line: Line = { peer, slot, onCall: refuse, onFail: () => {} }
    let opened = false
    const fail = (reason: string) => {
      if (opened) return line.onFail()
      peer.destroy()
      reject(new Error(reason))
    }
    peer.on('open', () => {
      opened = true
      resolve(line)
    })
    peer.on('connection', (caller) => line.onCall(caller))
    // Chamar um endereço vazio também gera erro, mas não derruba a linha.
    peer.on('error', ({ type }) => type !== 'peer-unavailable' && !peer.open && fail(type))
    peer.on('disconnected', () => fail('disconnected'))
  })
}

/** Chama os endereços; o primeiro que responder é o anfitrião. */
function scan({ peer }: Line, slots: number[], onFound: (hub: DataConnection, count: number) => void) {
  const calls = slots.map((slot) => peer.connect(hubId(slot), { reliable: true }))
  let settled = false
  const settle = (chosen?: DataConnection) => {
    if (settled) return
    settled = true
    for (const call of calls) if (call !== chosen) call?.close()
  }
  for (const call of calls)
    call?.on('data', (data) => {
      const count = field(data, 'count')
      if (settled || typeof count !== 'number') return
      settle(call)
      onFound(call, count)
    })
  return () => settle()
}

const allSlots = Array.from({ length: SLOTS }, (_, slot) => slot)

export function openMeeting(level: Difficulty, { onCount, onVerdict }: Handlers) {
  let stopped = false
  let attempt = 0
  let failures = 0
  let line: Line | null = null
  let sendHit: (() => void) | null = null
  /** Despede-se de quem está ligado a este aparelho. */
  let hangUp: (() => void) | null = null
  /** Já há ligação direta com alguém: o PeerJS pode cair sem fazer falta. */
  let linked = () => false
  let timers: ReturnType<typeof setTimeout>[] = []

  /** Abandona o papel atual. O que ainda chegar dele é ignorado por `live`. */
  function begin() {
    const current = ++attempt
    timers.forEach(clearTimeout)
    timers = []
    sendHit = null
    hangUp?.()
    hangUp = null
    linked = () => false
    if (line) line.onCall = refuse
    return () => !stopped && current === attempt
  }

  function retry(delay = 0) {
    begin()
    onCount(null, failures > 1)
    timers.push(setTimeout(() => void enter(), delay + Math.random() * 600))
  }

  const fail = () => retry(Math.min(1500 * 2 ** failures++, MAX_BACKOFF))

  function adopt(next: Line) {
    line = next
    next.onFail = () => {
      if (line === next && !stopped && !linked()) fail()
    }
  }

  async function enter() {
    const live = begin()
    if (line && !line.peer.open) {
      const { peer } = line
      line = null
      setTimeout(() => peer.destroy(), BYE_DELAY)
    }
    if (!line) {
      const next = takeKept() ?? (await openLine(null).catch(() => null))
      if (!live()) return next && keep(next)
      if (!next) return fail()
      adopt(next)
    }
    const current = line!
    const giveUp = setTimeout(() => {
      cancel()
      void claim(live)
    }, SCAN_TIMEOUT)
    timers.push(giveUp)
    const others = allSlots.filter((slot) => slot !== current.slot)
    const cancel = scan(current, others, (hub, count) => {
      if (!live()) return hub.close()
      clearTimeout(giveUp)
      join(hub, count)
    })
  }

  /** Ninguém atendeu: assume um endereço livre. */
  async function claim(live: () => boolean) {
    if (line!.slot !== null) return host(line!, line!.slot)
    const free = allSlots.filter((slot) => (busyUntil.get(slot) ?? 0) < Date.now())
    for (let tries = 0; tries < 3 && free.length; tries++) {
      const [slot] = free.splice(Math.floor(Math.random() * free.length), 1)
      const next = await openLine(slot).catch((error: Error) => error.message)
      if (!live()) return typeof next === 'object' && keep(next)
      if (typeof next === 'object') {
        const old = line
        adopt(next)
        old?.peer.destroy()
        return host(next, slot)
      }
      if (next !== 'unavailable-id') break
      busyUntil.set(slot, Date.now() + BUSY_TIME)
    }
    fail()
  }

  function host(self: Line, slot: number) {
    const live = begin()
    failures = 0
    const guests = new Map<DataConnection, number>()
    const collect = createMatcher()

    const tell = () => {
      const count = guests.size + 1
      for (const guest of guests.keys()) void guest.send({ count })
      onCount(count, false)
    }
    const drop = (guest: DataConnection) => {
      if (!guests.delete(guest) || !live()) return
      if (guests.size || self.peer.open) tell()
      else retry()
    }

    self.onCall = (guest) => {
      guest.on('open', () => {
        if (!live() || guests.size >= MAX_GUESTS) return guest.close()
        guests.set(guest, Date.now())
        tell()
      })
      guest.on('data', (data) => {
        if (!guests.has(guest)) return
        guests.set(guest, Date.now())
        const theirs = field(data, 'hit')
        if (typeof theirs === 'string' && Object.hasOwn(RANGES, theirs))
          collect(guest, theirs as Difficulty, (verdict) => void guest.send(verdict))
      })
      guest.on('close', () => drop(guest))
    }
    linked = () => guests.size > 0
    sendHit = () => collect(self, level, (verdict) => !stopped && onVerdict(verdict))
    hangUp = () => {
      const all = [...guests.keys()]
      // Depois do resultado da batida, que pode estar sendo entregue agora.
      setTimeout(() => all.forEach((guest) => void guest.send({ bye: true })), 100)
      setTimeout(() => all.forEach((guest) => guest.close()), BYE_DELAY)
    }
    timers.push(
      setInterval(() => {
        for (const [guest, heardAt] of [...guests])
          if (Date.now() - heardAt > SILENCE_LIMIT) {
            guest.close()
            drop(guest)
          }
        tell()
      }, TICK),
    )

    // Dois podem assumir ao mesmo tempo: vale o de endereço menor, e o outro se junta a ele.
    function yieldToLower() {
      if (!self.peer.open) return
      const lower = allSlots.slice(0, slot)
      const cancel = scan(self, lower, (hub, count) => (live() ? join(hub, count) : hub.close()))
      timers.push(setTimeout(cancel, RESCAN - 500), setTimeout(yieldToLower, RESCAN))
    }
    // Dá um instante para o outro terminar de assumir antes da primeira conferida.
    if (slot > 0) timers.push(setTimeout(yieldToLower, 1000))
    tell()
  }

  function join(hub: DataConnection, count: number) {
    const live = begin()
    failures = 0
    let heardAt = Date.now()
    hangUp = () => hub.close()
    linked = () => true
    sendHit = () => void hub.send({ hit: level })
    timers.push(
      setInterval(() => {
        if (Date.now() - heardAt > SILENCE_LIMIT) retry()
        else void hub.send({ here: true })
      }, TICK),
    )
    hub.on('data', (data) => {
      if (!live()) return
      heardAt = Date.now()
      if (field(data, 'bye')) return retry()
      const now = field(data, 'count')
      if (typeof now === 'number') return onCount(now, false)
      const verdict = parseVerdict(data)
      if (verdict) onVerdict(verdict)
    })
    hub.on('close', () => live() && retry())
    onCount(count, false)
  }

  void enter()
  return {
    /** Avisa que este aparelho sentiu a batida. Devolve `false` se ainda não há conexão. */
    hit() {
      sendHit?.()
      return sendHit !== null
    },
    close() {
      if (stopped) return
      begin()
      stopped = true
      if (line) keep(line)
      line = null
    },
  }
}
