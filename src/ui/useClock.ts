import { useEffect, useState } from 'react'

/** Segundos inteiros desde `startedAt` (`null` = ainda não começou); congela quando `running` é falso. */
export function useClock(startedAt: number | null, running: boolean) {
  const [now, setNow] = useState(startedAt ?? 0)
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [running])
  return startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000))
}
