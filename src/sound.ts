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

/** Ressonância da boca em cada vogal, em Hz: é o que faz o som lembrar fala. */
const VOWELS: Record<string, number> = { a: 950, e: 620, i: 1500, o: 520, u: 380 }

/** Sílaba do professor. `pitch` 1 é a voz normal; letras sem voz ficam mudas e devolvem `false`. */
export function playSyllable(letter: string, pitch: number) {
  const vowel = letter.normalize('NFD')[0]?.toLowerCase()
  const mouth = VOWELS[vowel]
  if (!mouth) return false
  if (!enabled) return true
  context ??= new AudioContext()
  const start = context.currentTime
  const end = start + 0.085
  const base = 210 * pitch
  const voice = new OscillatorNode(context, { type: 'sawtooth', frequency: base })
  voice.frequency.linearRampToValueAtTime(base * 1.12, end)
  const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: mouth, Q: 2.5 })
  const gain = new GainNode(context, { gain: 0 })
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(0.16, start + 0.012)
  gain.gain.linearRampToValueAtTime(0, end)
  voice.connect(filter).connect(gain).connect(context.destination)
  voice.start(start)
  voice.stop(end)
  return true
}

/** Passo de aula cumprido. */
export function playGood() {
  navigator.vibrate?.([15, 30, 25])
  if (!enabled) return
  ;[659, 988].forEach((note, i) => tone(note, i * 0.09, 0.18, 0.07, 'square'))
}

export function playLoss() {
  navigator.vibrate?.(120)
  if (!enabled) return
  ;[392, 330, 262].forEach((note, i) => tone(note, i * 0.16, 0.26, 0.07, 'square'))
}

export function playDraw() {
  navigator.vibrate?.([30, 60, 30])
  if (!enabled) return
  ;[440, 440].forEach((note, i) => tone(note, i * 0.18, 0.16, 0.07, 'square'))
}

/** Chegou uma provocação. */
export function playEmote(strong: boolean) {
  navigator.vibrate?.(strong ? [70, 50, 70, 50, 70] : 30)
  if (!enabled) return
  tone(660, 0, 0.09, 0.09, 'triangle')
  tone(strong ? 440 : 990, 0.09, 0.14, 0.09, 'triangle')
}

/** Há outro aparelho procurando. Devolve por quanto tempo (ms) este vai tremer. */
export function playNearby() {
  navigator.vibrate?.(60)
  if (enabled) tone(330, 0, 0.12, 0.05, 'sine')
  return 180
}

/** Este aparelho sentiu a batida. */
export function playBump() {
  navigator.vibrate?.(30)
  if (enabled) tone(150, 0, 0.12, 0.25, 'sine')
}

/** Os dois se encontraram. */
export function playFound() {
  navigator.vibrate?.([80, 40, 160])
  if (!enabled) return
  ;[523, 784, 1047].forEach((note, i) => tone(note, i * 0.08, 0.2, 0.08, 'square'))
}
