import { motion, useReducedMotion, type TargetAndTransition } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { playSyllable } from '../sound'
import type { Theme } from '../theme'
import { Icon } from './Icon'

export type Mood = 'talk' | 'happy' | 'sad'

/** Segundos por letra. */
const LETTER = 0.022
/** Letras entre uma sílaba falada e outra. */
const SYLLABLE = 4
const PITCH: Record<Mood, number> = { talk: 1, happy: 1.3, sad: 0.78 }

const REACTIONS: Record<Mood, (speech: number) => TargetAndTransition> = {
  talk: (speech) => ({
    rotate: [0, -6, 5, 0],
    scaleY: [1, 0.9, 1.06, 1],
    transition: { duration: 0.34, repeat: Math.round(speech / 0.34) },
  }),
  happy: () => ({
    y: [0, -22, 0, -12, 0],
    rotate: [0, 0, 360, 360, 360],
    scaleY: [0.8, 1.1, 0.85, 1.05, 1],
    transition: { duration: 0.9 },
  }),
  sad: () => ({ x: [0, -7, 7, -5, 5, 0], rotate: [0, -8, 8, -8, 0], transition: { duration: 0.6 } }),
}

interface Props {
  theme: Theme
  say: string
  mood: Mood
  /** Desenho ao lado da fala. */
  picture?: ReactNode
}

/** A peça principal, com o ícone do tema, vira professor e fala num balão. */
export function Tutor({ theme, say, mood, picture }: Props) {
  return (
    <div className="flex h-28 w-full min-w-[min(100vw-3rem,20rem)] items-center gap-3 px-1 lg:h-32">
      <div className="w-16 shrink-0 text-center text-sm font-bold lg:w-20">
        <motion.div animate={{ y: [0, -4, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}>
          <motion.div key={say} className="origin-bottom" animate={REACTIONS[mood](say.length * LETTER)}>
            <div
              className="keycap mx-auto mb-1.5 grid size-14 place-items-center lg:size-16"
              style={{ '--c': 'var(--hero)', color: 'var(--hero-ink)' } as React.CSSProperties}
            >
              <div className="size-8 lg:size-9">
                <Icon spec={theme.pieces.hero.icon} />
              </div>
            </div>
          </motion.div>
        </motion.div>
        Klotski
      </div>
      <motion.div
        key={say}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        className="relative flex h-full min-w-0 flex-1 origin-left items-center gap-2 rounded-2xl bg-(--shell-ink) p-2.5 text-left text-(--shell)"
      >
        <span aria-hidden className="absolute top-1/2 -left-1.5 size-4 -translate-y-1/2 rotate-45 rounded-xs bg-(--shell-ink)" />
        <Speech text={say} mood={mood} />
        {picture && <div className="relative h-full shrink-0">{picture}</div>}
      </motion.div>
    </div>
  )
}

/** O texto aparece letra a letra, com voz; um toque mostra tudo. O espaço já nasce do tamanho final. */
function Speech({ text, mood }: { text: string; mood: Mood }) {
  const still = useReducedMotion()
  const [shown, setShown] = useState(0)
  const count = still ? text.length : shown
  const timer = useRef<ReturnType<typeof setInterval>>(undefined)
  useEffect(() => {
    if (still) return
    let at = 0
    let spoken = -SYLLABLE
    timer.current = setInterval(() => {
      if (at >= text.length) return clearInterval(timer.current)
      if (at - spoken >= SYLLABLE) {
        // Sobe e desce como numa conversa, e a pergunta termina no agudo.
        const question = text.indexOf('?', at)
        const tune = question >= 0 && question - at < 8 ? 1.25 : 1 + 0.09 * Math.sin(at * 1.7)
        if (playSyllable(text[at], PITCH[mood] * tune)) spoken = at
      }
      setShown(++at)
    }, LETTER * 1000)
    return () => clearInterval(timer.current)
  }, [text, mood, still])

  function finish() {
    clearInterval(timer.current)
    setShown(text.length)
  }

  return (
    <div
      className="relative flex-1 text-xs leading-snug font-semibold min-[350px]:text-[0.8125rem] lg:text-base"
      onClick={finish}
    >
      <p role="status" className="sr-only">
        {text}
      </p>
      <p aria-hidden data-testid="speech">
        {text.slice(0, count)}
        <span className="opacity-0">{text.slice(count)}</span>
      </p>
    </div>
  )
}
