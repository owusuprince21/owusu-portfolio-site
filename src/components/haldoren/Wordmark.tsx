import { forwardRef } from 'react'
import { IDENTITY } from './data'

type WordmarkProps = {
  /** Unique id for the gradient so two copies can live on one page. */
  gradientId: string
  className: string
  variant: 'frame' | 'mobile'
}

const SETTINGS = {
  frame: { height: 260, x: 14, y: 214, length: 1412, bottomOpacity: 0.28 },
  mobile: { height: 240, x: 10, y: 210, length: 1420, bottomOpacity: 0.3 },
} as const

/** Giant white name that melts into the green at its feet. */
export const Wordmark = forwardRef<SVGSVGElement, WordmarkProps>(function Wordmark(
  { gradientId, className, variant },
  ref
) {
  const cfg = SETTINGS[variant]

  return (
    <svg
      ref={ref}
      className={className}
      viewBox={`0 0 1440 ${cfg.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="0.5" stopColor="#f1f5f3" stopOpacity="0.9" />
          <stop offset="1" stopColor="#d7e6de" stopOpacity={cfg.bottomOpacity} />
        </linearGradient>
      </defs>
      <text
        x={cfg.x}
        y={cfg.y}
        textLength={cfg.length}
        lengthAdjust="spacingAndGlyphs"
        fill={`url(#${gradientId})`}
      >
        {IDENTITY.name}
      </text>
    </svg>
  )
})
