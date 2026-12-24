import type { Mode } from '../game/challenge'
import { MODES } from './format'

/** Botão do cabeçalho que leva ao outro modo de jogo. */
export function ModeButton({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  const other = mode === 'blocks' ? 'numbers' : 'blocks'
  return (
    <button
      type="button"
      title={`Trocar para o jogo de ${MODES[other].toLowerCase()}`}
      className="rounded-xl px-2 py-1.5 text-sm font-semibold hover:bg-current/10 lg:px-3 lg:text-base"
      onClick={() => onChange(other)}
    >
      {MODES[other]}
    </button>
  )
}
