import type { Kind } from '../game/board'
import type { Theme } from '../theme'
import { Icon } from './Icon'

const ICON_SIZE: Record<Kind, string> = { small: '42%', domino: '40%', hero: '46%' }

interface Props {
  kind: Kind
  w: number
  h: number
  number?: number
  theme: Theme
}

/** A face da peça. O tamanho vem do elemento pai; `--cell` ajusta os detalhes. */
export function Keycap({ kind, w, h, number, theme }: Props) {
  const vertical = h > w
  return (
    <div
      className="keycap grid size-full place-items-center"
      style={{ '--c': `var(--${kind})`, color: `var(--${kind}-ink)` } as React.CSSProperties}
    >
      {number ? (
        // 6 e 9 levam traço, como nas peças de verdade.
        <span
          className={`leading-none font-bold ${number === 6 || number === 9 ? 'underline decoration-[0.09em] underline-offset-[0.14em]' : ''}`}
          style={{ fontSize: 'calc(var(--cell) * 0.48)' }}
        >
          {number}
        </span>
      ) : kind === 'domino' && theme.label ? (
        <span
          className="font-semibold whitespace-nowrap"
          style={{
            fontSize: `calc(var(--cell) * ${Math.min(0.3, 2 / theme.label.length)})`,
            rotate: vertical ? '-90deg' : undefined,
          }}
        >
          {theme.label}
        </span>
      ) : (
        <div className="aspect-square" style={{ width: w > h ? '20%' : ICON_SIZE[kind] }}>
          <Icon spec={theme.pieces[kind].icon} />
        </div>
      )}
    </div>
  )
}
