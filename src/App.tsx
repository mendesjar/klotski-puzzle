import { MotionConfig } from 'framer-motion'
import { useEffect, useLayoutEffect, useState } from 'react'
import { Duel } from './screens/Duel'
import { Solo } from './screens/Solo'
import { useSettings } from './settings'
import { setSoundEnabled } from './sound'
import { applyTheme } from './theme'
import { Customizer } from './ui/Customizer'

const invitedRoom = () => new URLSearchParams(location.search).get('sala')?.toUpperCase() ?? null
const NAV_BUTTON = 'rounded-xl px-2 py-1.5 hover:bg-current/10 lg:px-3'

export default function App() {
  const [settings, updateSettings] = useSettings()
  const { theme, sound } = settings
  const [customizing, setCustomizing] = useState(false)
  const [invite, setInvite] = useState(invitedRoom)
  const [dueling, setDueling] = useState(invite !== null)

  useLayoutEffect(() => applyTheme(theme), [theme])
  useEffect(() => setSoundEnabled(sound), [sound])

  function toggleDuel() {
    if (dueling) history.replaceState(null, '', location.pathname)
    setInvite(null)
    setDueling(!dueling)
  }

  const nav = (
    <div className="flex gap-1 text-sm font-semibold lg:text-base">
      <button type="button" className={NAV_BUTTON} onClick={toggleDuel}>
        {dueling ? 'Jogar solo' : 'Duelo'}
      </button>
      <button
        type="button"
        aria-pressed={sound}
        aria-label="Som"
        className={`${NAV_BUTTON} ${sound ? '' : 'line-through opacity-75'}`}
        onClick={() => updateSettings({ sound: !sound })}
      >
        Som
      </button>
      <button type="button" className={NAV_BUTTON} onClick={() => setCustomizing(true)}>
        Personalizar
      </button>
    </div>
  )
  const screen = { settings, updateSettings, nav }

  return (
    <MotionConfig reducedMotion="user">
      {dueling ? <Duel {...screen} initialCode={invite} /> : <Solo {...screen} />}
      <Customizer
        open={customizing}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setCustomizing(false)}
      />
    </MotionConfig>
  )
}
