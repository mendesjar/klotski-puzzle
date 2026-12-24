let context: AudioContext | null = null
let enabled = true

export const setSoundEnabled = (value: boolean) => {
  enabled = value
}

function tone(frequency: number, at: number, duration: number, volume: number, type: OscillatorType) {
  context ??= new AudioContext()
  const start = context.currentTime + at
  const oscillator = new OscillatorNode(context, { type, frequency })
  const gain = new GainNode(context, { gain: volume })
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + duration)
}

/** "Clac" do ímã encaixando. */
export function playSnap() {
  navigator.vibrate?.(8)
  if (!enabled) return
  tone(190, 0, 0.07, 0.25, 'sine')
  tone(2100, 0, 0.018, 0.06, 'square')
}

export function playWin() {
  navigator.vibrate?.([20, 40, 20, 40, 60])
  if (!enabled) return
  ;[523, 659, 784, 1047].forEach((note, i) => tone(note, i * 0.09, 0.22, 0.08, 'square'))
}
