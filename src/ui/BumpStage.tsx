import { motion } from 'framer-motion'
import type { BumpState } from '../duel/useBump'
import { Icon } from './Icon'
import { PIXEL_ICONS } from './pixelIcons'

const COLORS = [
  { name: 'azul', background: '#2f4a9e' },
  { name: 'verde', background: '#12703a' },
  { name: 'vermelho', background: '#a3202c' },
  { name: 'roxo', background: '#6b2fa0' },
  { name: 'marrom', background: '#7a4310' },
]

/** Desenho e cor saem do código da sala, então só coincidem em quem caiu na mesma. */
function signOf(code: string) {
  const hash = [...code].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  const icons = Object.keys(PIXEL_ICONS)
  return { icon: icons[hash % icons.length], ...COLORS[Math.floor(hash / icons.length) % COLORS.length] }
}

/** Cobre o tabuleiro enquanto os aparelhos se procuram. */
export function BumpStage({ state: { count, waiting, match } }: { state: BumpState }) {
  const sign = match && signOf(match.code)
  const near = count !== null && count > 1
  return (
    <div
      className="absolute inset-0 z-40 grid place-items-center overflow-hidden rounded-[calc(var(--cell)*0.22)] text-white transition-colors duration-300"
      style={{ background: sign?.background ?? '#17191a' }}
    >
      {sign ? (
        <motion.div
          role="img"
          aria-label={`${PIXEL_ICONS[sign.icon].name} em fundo ${sign.name}`}
          data-testid="sign"
          className="size-[calc(var(--cell)*2.6)]"
          initial={{ scale: 0, rotate: -25 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 13 }}
        >
          <Icon spec={sign.icon} />
        </motion.div>
      ) : (
        <>
          {near &&
            [0, 0.75].map((delay) => (
              <motion.span
                key={delay}
                aria-hidden
                className="absolute size-[calc(var(--cell)*2)] rounded-full border-4 border-[#7dff8a]"
                animate={{ scale: [0.4, 2.2], opacity: [0.8, 0] }}
                transition={{ duration: 1.5, delay, repeat: Infinity, ease: 'easeOut' }}
              />
            ))}
          <div aria-hidden className={`flex ${near ? 'text-[#7dff8a]' : 'opacity-60'}`}>
            {[-1, 1].map((side) => (
              <motion.div
                key={side}
                className="size-[calc(var(--cell)*1.5)]"
                animate={
                  waiting ? { x: 0 } : { x: [side * 26, side * 26, side * -4, side * 26], rotate: [0, 0, side * -8, 0] }
                }
                transition={waiting ? { duration: 0.1 } : { duration: 1.5, repeat: Infinity }}
              >
                <Icon spec="phone" />
              </motion.div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
