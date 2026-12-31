import { forwardRef, useCallback, useEffect, useState } from 'react'
import { useMotionPaused } from '@/components/providers/MotionProvider'
import { ASSETS, BADGE_ROWS, IDENTITY } from './data'
import { useElasticBadge } from './useElasticBadge'

/** Rendered into the static HTML, then replaced by the visitor's current year. */
const FALLBACK_YEAR = 2026

type BadgeProps = {
  /** Lets a mouse or pen hold, swing and stretch the badge. */
  interactive?: boolean
}

/** Lanyard with an ID sleeve. The pivot is the top of the strap. */
export const Badge = forwardRef<HTMLDivElement, BadgeProps>(function Badge(
  { interactive = false },
  ref
) {
  const [year, setYear] = useState(FALLBACK_YEAR)
  const calm = useMotionPaused()
  const { rootRef, rigRef, strapRef, bodyRef, handlers } = useElasticBadge(interactive, calm)

  // The page is prerendered, so the year is read in the browser rather than at build time.
  useEffect(() => {
    setYear(new Date().getFullYear())
  }, [])

  const setRoot = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref, rootRef]
  )

  return (
    <div ref={setRoot} className="hd-badge">
      <div ref={rigRef} className="hd-rig">
        <div ref={strapRef} className="hd-strap">
          <img src={ASSETS.badge} alt="" decoding="async" draggable={false} />
        </div>
        <div ref={bodyRef} className="hd-body">
          <img src={ASSETS.badge} alt="" decoding="async" draggable={false} />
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
          <div className="hd-hit" {...handlers} />
        </div>
      </div>
    </div>
  )
})
