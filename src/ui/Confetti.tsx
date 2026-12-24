import { motion } from 'framer-motion'

/** Posições fixas, espalhadas, para o confete não mudar a cada renderização. */
const PIECES = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  delay: ((i * 13) % 20) / 10,
  duration: 1.8 + ((i * 7) % 10) / 8,
  color: ['#ffe45c', '#ffffff', '#7dff8a', '#ff8a5c'][i % 4],
}))

/** Cai por cima do elemento pai, da altura do tabuleiro. */
export function Confetti() {
  return PIECES.map(({ left, delay, duration, color }, i) => (
    <motion.span
      key={i}
      aria-hidden
      className="absolute -top-3 size-2"
      style={{ left, background: color }}
      initial={{ y: 0, opacity: 0 }}
      animate={{ y: 'calc(var(--cell) * 5.6)', rotate: 270, opacity: [0, 1, 1, 0] }}
      transition={{ delay, duration, repeat: 2, ease: 'linear' }}
    />
  ))
}
