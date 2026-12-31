'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { Pause, Play } from 'lucide-react'

type MotionContextValue = {
  /** True when decorative animation must be stopped (system setting or user choice). */
  paused: boolean
  toggle: () => void
}

const MotionContext = createContext<MotionContextValue>({ paused: false, toggle: () => undefined })

/**
 * Single source of truth for decorative motion. The system "reduce motion" setting
 * sets the default; the visitor can override it with the pause control.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const [systemReduced, setSystemReduced] = useState(false)
  const [userChoice, setUserChoice] = useState<boolean | null>(null)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setSystemReduced(query.matches)
    const onChange = (event: MediaQueryListEvent) => setSystemReduced(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const paused = userChoice ?? systemReduced

  useEffect(() => {
    document.documentElement.dataset.motion = paused ? 'paused' : 'running'
  }, [paused])

  const toggle = useCallback(() => setUserChoice(!paused), [paused])
  const value = useMemo(() => ({ paused, toggle }), [paused, toggle])

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>
}

/** Pauses decorative motion for one subtree, for example while it is scrolled out of view. */
export function MotionPauseScope({ when, children }: { when: boolean; children: ReactNode }) {
  const parent = useContext(MotionContext)
  const value = useMemo(
    () => ({ paused: parent.paused || when, toggle: parent.toggle }),
    [parent, when]
  )
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>
}

export function useMotionPaused(): boolean {
  return useContext(MotionContext).paused
}

/** Fixed control that lets visitors stop all moving background and decorative effects. */
export function MotionToggle({ className = 'bottom-4 left-4' }: { className?: string }) {
  const { paused, toggle } = useContext(MotionContext)

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={paused}
      aria-label="Pause animations"
      title={paused ? 'Animations paused. Select to resume.' : 'Pause animations'}
      className={`focus-outline fixed ${className} z-[60] flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-dark-card text-dark-text transition-colors duration-200 hover:bg-white/10`}
    >
      {paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
    </button>
  )
}
