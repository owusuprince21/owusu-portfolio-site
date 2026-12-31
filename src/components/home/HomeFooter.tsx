'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { SOCIALS } from './content'

export function HomeFooter() {
  const [year, setYear] = useState(2026)

  // The page is prerendered, so the year is read in the browser.
  useEffect(() => {
    setYear(new Date().getFullYear())
  }, [])

  return (
    <footer className="pf-footer">
      <div className="pf-wrap">
        <p>© {year} Prince Owusu</p>
        <nav aria-label="Social links">
          {SOCIALS.map((social) => (
            <a key={social.label} href={social.href} target="_blank" rel="noopener noreferrer">
              {social.label}
            </a>
          ))}
          <Link href="/blog">News</Link>
        </nav>
      </div>
    </footer>
  )
}
