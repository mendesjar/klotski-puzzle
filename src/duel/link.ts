import type { EmoteId } from './emotes'
import type { Role, Sync } from './room'
import { openSocket } from './socket'

const TICK = 4000
const SILENCE_LIMIT = 14_000
const FULL = 'full'
/** Para o convidado, o outro lado é sempre o anfitrião. */
const HOST = 'host'

interface Handlers {
  /** O que contar ao outro lado. */
  outgoing: () => Sync
  /** Devolve `false` para recusar quem mandou a mensagem. */
  receive: (data: unknown) => boolean
  onStatus: (connected: boolean) => void
  onFull: () => void
}

/**
 * Mantém os dois navegadores em contato pelo servidor de duelos. Um pulso periódico
 * reenvia o estado e percebe quando o outro some, então qualquer um pode fechar a
 * página e voltar quando quiser.
 */
export function openLink(code: string, role: Role, { outgoing, receive, onStatus, onFull }: Handlers) {
  /** Com quem está falando; `null` enquanto o outro não aparece. */
  let partner: string | null = null
  let heardAt = 0

  function lose() {
    if (partner === null) return
    partner = null
    onStatus(false)
  }

  const tell = (data: unknown, to = partner) => {
    if (role === 'guest') socket.send({ data })
    else if (to !== null) socket.send({ to, data })
  }

  const socket = openSocket(() => `/room/${code}?role=${role}&id=${outgoing().id}`, {
    // O convidado se apresenta; o anfitrião responde a quem aceitar.
    onOpen: () => role === 'guest' && tell(outgoing()),
    onDown: lose,
    onData({ from, data, joined, gone }) {
      if (joined) return tell(outgoing())
      const sender = role === 'guest' ? HOST : String(from)
      if (gone) return sender === partner ? lose() : undefined
      if (role === 'guest' && data === FULL) return onFull()
      if (!receive(data)) return role === 'host' ? tell(FULL, sender) : undefined
      heardAt = Date.now()
      if (partner === sender) return
      partner = sender
      onStatus(true)
      if (role === 'host') tell(outgoing())
    },
  })

  const timer = setInterval(() => {
    if (partner !== null && Date.now() - heardAt > SILENCE_LIMIT) lose()
    tell(outgoing())
  }, TICK)

  return {
    /** Conta uma mudança sem esperar o próximo pulso. */
    announce: () => tell(outgoing()),
    /** O emoji vai de carona num estado completo. */
    emote: (emote: EmoteId) => tell({ ...outgoing(), emote }),
    farewell: (message: Sync) => tell(message),
    close() {
      clearInterval(timer)
      socket.close()
    },
  }
}
