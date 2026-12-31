import { forwardRef, useEffect, useState, type PointerEventHandler } from 'react'
import { ASSETS, BADGE_ROWS, IDENTITY } from './data'

/** Rendered into the static HTML, then replaced by the visitor's current year. */
const FALLBACK_YEAR = 2026

type BadgeProps = {
  onHover?: PointerEventHandler<HTMLDivElement>
}

/** Lanyard with an ID sleeve. The pivot is the top of the strap. */
export const Badge = forwardRef<HTMLDivElement, BadgeProps>(function Badge({ onHover }, ref) {
  const [year, setYear] = useState(FALLBACK_YEAR)

  // The page is prerendered, so the year is read in the browser rather than at build time.
  useEffect(() => {
    setYear(new Date().getFullYear())
  }, [])

  return (
    <div ref={ref} className="hd-badge">
      <img src={ASSETS.badge} alt="" decoding="async" />
      <div className="hd-card">
        <h4>
          {IDENTITY.cardTitle[0]}
          <br />
          {IDENTITY.cardTitle[1]}
        </h4>
        <span className="yr">{year}</span>
        <div className="role">{IDENTITY.cardRole}</div>
        <div className="ph" role="img" aria-label="Portrait of Prince Owusu" />
        {BADGE_ROWS.map(([label, value]) => (
          <div className="row" key={label}>
            <span>{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <div className="hd-hit" onPointerEnter={onHover} />
    </div>
  )
})
