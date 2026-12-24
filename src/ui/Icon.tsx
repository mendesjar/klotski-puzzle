import type { IconSpec } from '../theme'
import { INTERFACE_ICONS, PIXEL_ICONS } from './pixelIcons'

/** Preenche a largura do elemento pai e herda a cor do texto. */
export function Icon({ spec }: { spec: IconSpec }) {
  const pixels = PIXEL_ICONS[spec] ?? INTERFACE_ICONS[spec]
  return (
    <svg viewBox="0 0 8 8" className="block size-full" aria-hidden shapeRendering="crispEdges">
      {pixels ? (
        <path
          fill="currentColor"
          d={pixels.rows
            .flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')))
            .join('')}
        />
      ) : (
        <text x="4" y="4.3" fontSize="7" fontWeight="700" fill="currentColor" textAnchor="middle" dominantBaseline="central">
          {spec}
        </text>
      )}
    </svg>
  )
}
