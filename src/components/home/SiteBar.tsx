'use client'

import { useEffect, useState } from 'react'
import { MotionToggle } from '@/components/providers/MotionProvider'
import { NAV_LINKS } from './content'

/** Navigation for the sections below the hero. The hero has its own buttons, so it hides there. */
export function SiteBar() {
  const [past, setPast] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      const hero = document.getElementById('home')
      setPast(hero !== null && hero.getBoundingClientRect().bottom < window.innerHeight * 0.4)
    }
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
      {/*
        Only the hero has looping motion, so the pause control leaves with it. Small screens have no
        room for it: motion plays there unless the device asks for reduced motion.
      */}
      {past ? null : <MotionToggle className="bottom-4 left-4 max-[820px]:hidden" />}
    </>
  )
}
