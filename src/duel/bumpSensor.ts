/** Salto na aceleração (m/s²) entre duas leituras que conta como batida. */
const THRESHOLD = 8
/** Uma batida treme por um tempo; não conta duas vezes. */
const REST = 1000

type Guarded = typeof DeviceMotionEvent & { requestPermission?: () => Promise<PermissionState> }

/** No iPhone o sensor precisa de permissão, pedida dentro de um toque. */
export async function allowMotion(): Promise<boolean> {
  if (!('DeviceMotionEvent' in window)) return false
  const { requestPermission } = DeviceMotionEvent as Guarded
  if (!requestPermission) return true
  try {
    return (await requestPermission.call(DeviceMotionEvent)) === 'granted'
  } catch {
    return false
  }
}

export function watchBumps(onBump: () => void, onSensor: () => void) {
  let last: [number, number, number] | null = null
  let quietUntil = 0
  let found = false

  function read({ accelerationIncludingGravity: a }: DeviceMotionEvent) {
    // Computadores disparam o evento sem leitura nenhuma.
    if (!a || a.x === null || a.y === null || a.z === null) return
    if (!found) onSensor()
    found = true
    const before = last
    last = [a.x, a.y, a.z]
    const now = performance.now()
    if (!before || now < quietUntil) return
    if (Math.hypot(a.x - before[0], a.y - before[1], a.z - before[2]) < THRESHOLD) return
    quietUntil = now + REST
    onBump()
  }

  window.addEventListener('devicemotion', read)
  return {
    /** Ignora o sensor enquanto o próprio aparelho vibra. */
    mute(ms: number) {
      quietUntil = Math.max(quietUntil, performance.now() + ms)
    },
    stop: () => window.removeEventListener('devicemotion', read),
  }
}
