import { useEffect, useState } from 'react'
import type { Mode } from './game/challenge'
import type { Difficulty } from './game/solver'
import { THEMES, type Theme } from './theme'

export interface Settings {
  theme: Theme
  /** Última personalização, preservada quando se volta a um tema pronto. */
  custom: Theme | null
  sound: boolean
  mode: Mode
  difficulty: Difficulty
  solved: number
  /** Aulas concluídas. */
  lessons: string[]
  /** Nome usado nos duelos. */
  name: string
}

const KEY = 'klotski:settings:v1'
const DEFAULTS: Settings = {
  theme: THEMES[0],
  custom: null,
  sound: true,
  mode: 'blocks',
  difficulty: 'easy',
  solved: 0,
  lessons: [],
  name: '',
}

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings))
    } catch {
      // Armazenamento bloqueado ou cheio: o jogo segue, só não lembra as escolhas.
    }
  }, [settings])
  const update = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }))
  return [settings, update] as const
}
