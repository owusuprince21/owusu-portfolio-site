'use client'

import type { ReactNode } from 'react'
import { MotionConfig, motion } from 'framer-motion'

type RevealProps = { children: ReactNode; className?: string; delay?: number }

/** Lifts content into place once, the first time it enters the viewport. */
export function Reveal({ children, className, delay = 0 }: RevealProps) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className={className}
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.6, delay, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  )
}
