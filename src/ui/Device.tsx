import { COLS, ROWS, samePlace, type Piece } from '../game/board'
import type { Block } from './Board'
import { clock } from './format'

/** Miniatura do padrão no visor; um ponto marca as peças já encaixadas. */
export function Pattern({ pattern, blocks }: { pattern: Piece[]; blocks: Block[] }) {
  return (
    <svg
      viewBox={`0 0 ${COLS} ${ROWS}`}
      className="h-full"
      role="img"
      aria-label="Padrão da fase"
      data-testid="pattern"
    >
      {pattern.map((p) => (
        <g key={p.id}>
        <rect
          x={p.x + 0.05}
          y={p.y + 0.05}
          width={p.w - 0.1}
          height={p.h - 0.1}
          rx={0.18}
          fill={`var(--${p.kind})`}
          stroke="#fff"
          strokeOpacity={0.6}
          strokeWidth={0.06}
        />
        {blocks.some((b) => b.placed && samePlace(b, p)) && (
          <circle cx={p.x + p.w / 2} cy={p.y + p.h / 2} r={0.2} fill={`var(--${p.kind}-ink)`} />
        )}
        </g>
      ))}
    </svg>
  )
}

export interface PadAction {
  label: string
  run?: () => void
}

interface PadProps {
  up: PadAction
  down: PadAction
  cancel: PadAction
  confirm: PadAction
}

/** Os quatro botões coloridos do console. */
export function Pad({ up, down, cancel, confirm }: PadProps) {
  const buttons = [
    { ...up, glyph: '▲', color: '#f0713a', area: 'col-start-2 row-start-1' },
    { ...cancel, glyph: '✕', color: '#dc3545', area: 'col-start-1 row-start-2' },
    { ...confirm, glyph: '○', color: '#27a644', area: 'col-start-3 row-start-2' },
    { ...down, glyph: '▼', color: '#3458d4', area: 'col-start-2 row-start-3' },
  ]
  return (
    <div className="grid grid-cols-3 grid-rows-3">
      {buttons.map(({ glyph, color, area, label, run }) => (
        <button
          key={glyph}
          type="button"
          title={label}
          aria-label={label}
          disabled={!run}
          onClick={run}
          className={`${area} grid size-9 place-items-center rounded-xl text-sm font-bold text-white shadow-[inset_0_2px_2px_rgb(255_255_255/0.4),inset_0_-3px_4px_rgb(0_0_0/0.3),0_1px_2px_rgb(0_0_0/0.4)] transition active:translate-y-px disabled:opacity-45`}
          style={{ background: color }}
        >
          {glyph}
        </button>
      ))}
    </div>
  )
}

/** Visor durante a partida. */
export function RunScreen({ moves, seconds }: { moves: number; seconds: number }) {
  return (
    <div className="m-auto space-y-2 text-center" aria-live="off">
      <div className="text-3xl leading-none">{moves}</div>
      <div>{moves === 1 ? 'movimento' : 'movimentos'}</div>
      <div className="text-lg leading-none">{clock(seconds)}</div>
    </div>
  )
}
