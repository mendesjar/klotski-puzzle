import { useEffect, useState } from 'react'

/** Segundos inteiros desde `startedAt`; congela quando `running` é falso. */
export function useClock(startedAt: number, running: boolean) {
  const [now, setNow] = useState(startedAt)
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [running])
  return Math.max(0, Math.floor((now - startedAt) / 1000))
}
