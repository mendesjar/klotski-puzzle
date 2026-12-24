import { motion } from 'framer-motion'
import { Confetti } from './Confetti'
import { Icon } from './Icon'

export type Outcome = 'win' | 'loss' | 'draw'

const LOOKS: Record<Outcome, { title: string; icon: string; background: string; ink: string }> = {
  win: { title: 'Vitória!', icon: 'crown', background: '#12803c', ink: '#ffe45c' },
  loss: { title: 'Derrota', icon: 'skull', background: '#a3202c', ink: '#ffffff' },
  draw: { title: 'Empate', icon: 'ring', background: '#2f4a9e', ink: '#ffffff' },
}

/** Cobre o tabuleiro com o resultado da rodada. */
export function ResultBanner({ outcome, detail }: { outcome: Outcome; detail: string }) {
  const { title, icon, background, ink } = LOOKS[outcome]
  return (
    <motion.div
      role="status"
      data-outcome={outcome}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
      className="absolute inset-0 z-40 grid place-items-center overflow-hidden rounded-[calc(var(--cell)*0.22)] p-3 text-center text-white"
      style={{ background: `color-mix(in oklab, ${background} 93%, transparent)` }}
    >
      {outcome === 'win' && <Confetti />}
      <div className="relative w-full">
        <motion.div
          className="mx-auto size-[calc(var(--cell)*1.5)]"
          style={{ color: ink }}
          animate={outcome === 'win' ? { y: [0, -10, 0] } : outcome === 'loss' ? { rotate: [0, -9, 9, 0] } : {}}
          transition={{ duration: 0.6, repeat: 2 }}
        >
          <Icon spec={icon} />
        </motion.div>
        <div className="mt-3 font-lcd text-[length:calc(var(--cell)*0.72)] leading-none" style={{ color: ink }}>
          {title}
        </div>
        <div className="mt-2 text-sm font-semibold lg:text-lg">{detail}</div>
      </div>
    </motion.div>
  )
}
