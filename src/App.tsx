import { MotionConfig } from 'framer-motion'
import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react'
import { Solo } from './screens/Solo'
import { useSettings } from './settings'
import { setSoundEnabled } from './sound'
import { applyTheme } from './theme'
import { Customizer } from './ui/Customizer'
import { Icon } from './ui/Icon'
import type { Nav } from './ui/Layout'

const Duel = lazy(() => import('./screens/Duel').then((module) => ({ default: module.Duel })))

const invitedRoom = () => new URLSearchParams(location.search).get('sala')?.toUpperCase() ?? null
const NAV_BUTTON = 'rounded-xl px-2 py-1.5 hover:bg-current/10 lg:px-3'
const ICON_BUTTON = 'rounded-xl px-2 py-1 hover:bg-current/10 lg:p-2'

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

  const nav: Nav = (first) => (
    <div className="flex items-center gap-1 text-sm font-semibold lg:text-base">
      <button
        type="button"
        className={NAV_BUTTON}
        aria-label={first?.hint}
        title={first?.hint}
        onClick={first?.run ?? toggleDuel}
      >
        {first?.label ?? (dueling ? 'Jogar solo' : 'Duelo')}
      </button>
      <button
        type="button"
        aria-pressed={sound}
        aria-label="Som"
        title={sound ? 'Desligar som' : 'Ligar som'}
        className={ICON_BUTTON}
        onClick={() => updateSettings({ sound: !sound })}
      >
        <span className="block size-6">
          <Icon spec={sound ? 'sound-on' : 'sound-off'} />
        </span>
      </button>
      <button
        type="button"
        aria-label="Personalizar"
        title="Personalizar"
        className={ICON_BUTTON}
        onClick={() => setCustomizing(true)}
      >
        <span className="block size-6">
          <Icon spec="brush" />
        </span>
      </button>
    </div>
  )
  const screen = { settings, updateSettings, nav }

  return (
    <MotionConfig reducedMotion="user">
      <Suspense>
        {dueling ? <Duel {...screen} initialCode={invite} /> : <Solo {...screen} />}
      </Suspense>
      <Customizer
        open={customizing}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setCustomizing(false)}
      />
    </MotionConfig>
  )
}
