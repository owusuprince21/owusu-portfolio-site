'use client'

import { useEffect, useState } from 'react'
import SplashCursor from '@/components/SplashCursor'
import { useMotionPaused } from '@/components/providers/MotionProvider'

/** Fluid cursor is desktop only: it needs a fine pointer and costs GPU time every frame. */
function shouldRunFluidCursor() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  if (window.matchMedia('(hover: none), (pointer: coarse)').matches) return false
  return window.matchMedia('(min-width: 1024px)').matches
}

export function SplashCursorLayer() {
  const [enabled, setEnabled] = useState(false)
  const paused = useMotionPaused()

  useEffect(() => {
    setEnabled(shouldRunFluidCursor())
  }, [])

  if (!enabled || paused) return null

  return (
    <SplashCursor
      SIM_RESOLUTION={96}
      DYE_RESOLUTION={512}
      DENSITY_DISSIPATION={3.5}
      VELOCITY_DISSIPATION={2}
      PRESSURE={0.1}
      CURL={3}
      SPLAT_RADIUS={0.2}
      SPLAT_FORCE={6000}
      COLOR_UPDATE_SPEED={10}
      SHADING={false}
      RAINBOW_MODE={false}
      COLOR="#A855F7"
    />
  )
}
