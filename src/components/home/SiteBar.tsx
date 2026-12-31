'use client'

import { useEffect, useState } from 'react'
import { MotionToggle } from '@/components/providers/MotionProvider'
import { NAV_LINKS } from './content'

/** Navigation for the sections below the hero. The hero has its own buttons, so it hides there. */
export function SiteBar() {
  const [past, setPast] = useState(false)

  useEffect(() => {
    const onScroll = () => setPast(window.scrollY > window.innerHeight * 0.6)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <>
      <header className={`pf-bar${past ? ' is-on' : ''}`}>
        <div className="pf-wrap">
          <a className="pf-brand" href="#home">
            Owusu
          </a>
          <nav aria-label="Page sections">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      {/* Only the hero has looping motion, so the pause control leaves with it. */}
      {past ? null : (
        <MotionToggle className="left-1/2 top-3 -translate-x-1/2 min-[821px]:bottom-4 min-[821px]:left-4 min-[821px]:top-auto min-[821px]:translate-x-0" />
      )}
    </>
  )
}
