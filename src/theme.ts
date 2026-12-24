import type { Kind } from './game/board'

/** Ícone: nome de um desenho em PIXEL_ICONS ou qualquer caractere/emoji. */
export type IconSpec = string

export interface PieceStyle {
  color: string
  ink: string
  icon: IconSpec
}

export interface Theme {
  id: string
  name: string
  pieces: Record<Kind, PieceStyle>
  /** Texto gravado nas peças duplas. Vazio = usa o ícone. */
  label: string
  shell: string
  well: string
  page: string
}

const style = (color: string, ink: string, icon: IconSpec): PieceStyle => ({ color, ink, icon })

export const THEMES: Theme[] = [
  {
    id: 'neon',
    name: 'Neon',
    pieces: {
      small: style('#e2fb1c', '#16180f', 'ring'),
      domino: style('#26272a', '#e2fb1c', 'bolt'),
      hero: style('#e2fb1c', '#16180f', 'bot'),
    },
    label: 'Klotski',
    shell: '#f1f1ee',
    well: '#92958c',
    page: '#cfe21c',
  },
  {
    id: 'candy',
    name: 'Chiclete',
    pieces: {
      small: style('#ff6aa8', '#4d0f2b', 'heart'),
      domino: style('#5b2a86', '#ffd1e8', 'star'),
      hero: style('#ffd23f', '#5b2a86', 'cat'),
    },
    label: '',
    shell: '#fff3f8',
    well: '#d59dbd',
    page: '#ffb3d1',
  },
  {
    id: 'ocean',
    name: 'Recife',
    pieces: {
      small: style('#7ce0f9', '#0a2540', 'gem'),
      domino: style('#0f3357', '#7ce0f9', 'bolt'),
      hero: style('#ff8a5c', '#3a1206', 'ghost'),
    },
    label: 'Recife',
    shell: '#e8f4f8',
    well: '#6c9fb8',
    page: '#0e6ba8',
  },
  {
    id: 'grove',
    name: 'Bosque',
    pieces: {
      small: style('#f2c14e', '#3b2a14', 'flower'),
      domino: style('#5a3a22', '#f6dfa4', 'sword'),
      hero: style('#d8442f', '#fff1d6', 'crown'),
    },
    label: '',
    shell: '#f0e6cf',
    well: '#a08d68',
    page: '#2f5d3a',
  },
  {
    id: 'midnight',
    name: 'Meia-noite',
    pieces: {
      small: style('#8b7bff', '#120f26', 'star'),
      domino: style('#37325a', '#c3baff', 'note'),
      hero: style('#3ff0b5', '#06281d', 'skull'),
    },
    label: '',
    shell: '#28243d',
    well: '#100e19',
    page: '#14121f',
  },
  {
    id: 'handheld',
    name: 'Portátil',
    pieces: {
      small: style('#9bbc0f', '#0f380f', 'ghost'),
      domino: style('#306230', '#c5dc5a', 'bolt'),
      hero: style('#b5344f', '#ffe3e8', 'heart'),
    },
    label: 'Start',
    shell: '#cfccc3',
    well: '#4b5139',
    page: '#8a8a94',
  },
]

/** Preto ou branco, o que for mais legível sobre a cor. */
export function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.19 ? '#17181a' : '#ffffff'
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement.style
  for (const [kind, { color, ink }] of Object.entries(theme.pieces)) {
    root.setProperty(`--${kind}`, color)
    root.setProperty(`--${kind}-ink`, ink)
  }
  for (const surface of ['shell', 'well', 'page'] as const) {
    root.setProperty(`--${surface}`, theme[surface])
    root.setProperty(`--${surface}-ink`, inkOn(theme[surface]))
  }
}
