/** Provocações que um jogador manda para o outro. */
export const EMOTES = [
  { id: 'poke', name: 'Cutucar' },
  { id: 'laugh', name: 'Rir' },
  { id: 'cool', name: 'Se achar' },
  { id: 'scream', name: 'Assustar' },
  { id: 'fire', name: 'Botar fogo' },
  { id: 'turtle', name: 'Chamar de lento' },
] as const

export type EmoteId = (typeof EMOTES)[number]['id']

export interface Emote {
  key: number
  id: EmoteId
  /** Enviado por este jogador, e não recebido. */
  mine: boolean
}

/** Tempo na tela, em ms. */
export const EMOTE_LIFETIME = 2400
/** Intervalo mínimo entre dois envios, em ms. */
export const EMOTE_COOLDOWN = 600

/** Emoji que veio de carona numa mensagem do outro navegador, se houver. */
export function parseEmote(data: unknown): EmoteId | null {
  const id = typeof data === 'object' && data !== null && 'emote' in data ? data.emote : null
  return EMOTES.find((e) => e.id === id)?.id ?? null
}
