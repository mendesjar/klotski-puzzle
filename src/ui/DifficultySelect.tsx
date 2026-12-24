import type { Difficulty } from '../game/solver'
import { DIFFICULTIES } from './format'

interface Props {
  value: Difficulty
  onChange: (value: Difficulty) => void
  disabled?: boolean
  className?: string
}

export function DifficultySelect({ value, onChange, disabled, className = '' }: Props) {
  return (
    <select
      aria-label="Dificuldade"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as Difficulty)}
      className={`action ${className}`}
    >
      {DIFFICULTIES.map(([d, name]) => (
        <option key={d} value={d} className="bg-white text-black">
          {name}
        </option>
      ))}
    </select>
  )
}
