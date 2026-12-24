import type { Difficulty } from '../game/solver'
import { DIFFICULTIES } from './format'

interface Props {
  value: Difficulty
  onChange: (value: Difficulty) => void
  disabled?: boolean
  className?: string
}

/** Os três níveis lado a lado; travado, serve só para mostrar o atual. */
export function LevelPicker({ value, onChange, disabled, className = 'grid' }: Props) {
  return (
    <div className={`grid-cols-3 gap-2 ${className}`} role="group" aria-label="Nível">
      {DIFFICULTIES.map(([level, name]) => (
        <button
          key={level}
          type="button"
          aria-pressed={level === value}
          disabled={disabled}
          onClick={() => level !== value && onChange(level)}
          className={`action px-2! ${level === value ? 'opacity-100! ring-2 ring-(--shell-ink) ring-inset' : ''}`}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
