import { AnimatePresence, motion, type TargetAndTransition } from 'framer-motion'
import { LottieLight, useLottieLight } from 'lottie-react'
import { useState } from 'react'
import cool from '../assets/emotes/cool.json?url'
import fire from '../assets/emotes/fire.json?url'
import laugh from '../assets/emotes/laugh.json?url'
import poke from '../assets/emotes/poke.json?url'
import scream from '../assets/emotes/scream.json?url'
import turtle from '../assets/emotes/turtle.json?url'
import { EMOTE_COOLDOWN, EMOTE_LIFETIME, EMOTES, type Emote, type EmoteId } from '../duel/emotes'

/** Noto Animated Emoji, do Google (CC BY 4.0). */
const ANIMATIONS: Record<EmoteId, string> = { cool, fire, laugh, poke, scream, turtle }

/** Como cada emoji se mexe ao chegar. */
const MOVES: Record<EmoteId, TargetAndTransition> = {
  poke: { x: [160, 0, 50, 0, 50, 0, 160], opacity: [0, 1, 1, 1, 1, 1, 0] },
  laugh: { rotate: [0, -18, 18, -18, 18, -18, 0], y: [30, 0, -8, 0, -8, 0, 0], opacity: [0, 1, 1, 1, 1, 1, 0] },
  cool: { y: [-160, 10, 0, 0, 0], scale: [1, 1, 1.2, 1.2, 1], opacity: [0, 1, 1, 1, 0] },
  scream: { scale: [0.2, 1.5, 1.2, 1.5, 1.2, 1.5, 0.6], opacity: [0, 1, 1, 1, 1, 1, 0] },
  fire: { y: [80, 0, -10, -20, -90], scale: [0.5, 1.3, 1.1, 1.4, 0.8], opacity: [0, 1, 1, 1, 0] },
  turtle: { x: [150, -150], y: [0, -6, 0, -6, 0, -6, 0], opacity: [0, 1, 1, 1, 1, 0] },
}

/** Ponto da animação, em %, que melhor representa o emoji parado. */
const POSES: Partial<Record<EmoteId, number>> = { scream: 50 }

/** Parado até ser tocado, para não gastar processamento durante a partida. */
function EmoteButton({ id, name, disabled, onSend }: { id: EmoteId; name: string; disabled: boolean; onSend: () => void }) {
  const { setDisplayRef, play, seek, stop } = useLottieLight({
    src: ANIMATIONS[id],
    autoplay: false,
    loop: false,
    subscriptions: { ready: pose, complete: pose },
  })

  function pose() {
    seek({ percent: POSES[id] ?? 0 })
  }

  function replay() {
    stop()
    play()
  }

  return (
    <motion.button
      type="button"
      title={name}
      aria-label={name}
      disabled={disabled}
      onClick={() => {
        replay()
        onSend()
      }}
      onHoverStart={replay}
      whileHover={{ scale: 1.15 }}
      whileTap={{ scale: 0.75 }}
      className="size-9 touch-manipulation rounded-xl p-0.5 disabled:opacity-35 disabled:grayscale lg:size-14 lg:p-1"
    >
      <div ref={setDisplayRef} className="pointer-events-none size-full" />
    </motion.button>
  )
}

/** Barra na lateral direita com os emojis para enviar. */
export function EmoteBar({ disabled, onSend }: { disabled: boolean; onSend: (id: EmoteId) => void }) {
  const [resting, setResting] = useState(false)

  function send(id: EmoteId) {
    if (resting) return
    onSend(id)
    setResting(true)
    setTimeout(() => setResting(false), EMOTE_COOLDOWN)
  }

  return (
    <div
      role="group"
      aria-label="Provocar o adversário"
      className="shell flex flex-col gap-0.5 rounded-2xl p-0.5 lg:gap-1 lg:rounded-3xl lg:p-2"
    >
      {EMOTES.map(({ id, name }) => (
        <EmoteButton key={id} id={id} name={name} disabled={disabled} onSend={() => send(id)} />
      ))}
    </div>
  )
}

/** Emojis em cena, na altura do visor. Não bloqueiam toques nem cobrem o tabuleiro. */
export function EmoteStage({ emotes, rival }: { emotes: Emote[]; rival: string }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-50 h-28 lg:h-36" aria-live="polite">
      <AnimatePresence>
        {emotes.map(({ key, id, mine }) => {
          const { name } = EMOTES.find((e) => e.id === id)!
          return (
            <motion.div
              key={key}
              data-emote={id}
              data-mine={mine}
              className={`absolute inset-x-0 text-center ${mine ? 'top-0' : 'top-3'}`}
              exit={{ opacity: 0 }}
            >
              <motion.div
                aria-hidden
                className={`mx-auto drop-shadow-lg ${mine ? 'size-9' : 'size-20 lg:size-28'}`}
                initial={{ opacity: 0 }}
                animate={mine ? { y: [30, 0, -10], opacity: [0, 0.9, 0] } : MOVES[id]}
                transition={{ duration: (mine ? 0.5 : 1) * (EMOTE_LIFETIME / 1000), ease: 'easeInOut' }}
              >
                <LottieLight src={ANIMATIONS[id]} autoplay loop className="size-full" />
              </motion.div>
              <span className={mine ? 'sr-only' : 'mt-1 inline-block rounded-full bg-[#17191a] px-3 py-0.5 text-sm font-bold text-white'}>
                {mine ? `Enviado: ${name}` : <>{rival}<span className="sr-only"> mandou: {name}</span></>}
              </span>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
