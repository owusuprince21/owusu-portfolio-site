'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import dynamic from 'next/dynamic'
import { flushSync } from 'react-dom'
import ElectricBorder from '@/components/ElectricBorder'
import { MotionPauseScope, useMotionPaused } from '@/components/providers/MotionProvider'
import { Badge } from './Badge'
import { ASSETS, CONTACT, IDENTITY, TRANSITION_CLIP, type CaseStudy } from './data'
import { clearAnimations, nextFrames, play, settled, wait } from './motion'
import {
  computePose,
  fitHero,
  isMobile,
  MOBILE_MAX,
  viewportUnit,
  type Mode,
  type Pose,
  type Viewport,
} from './pose'
import { Wordmark } from './Wordmark'

const Particles = dynamic(() => import('@/components/Particles'), { ssr: false })

type Phase = 'hero' | 'diving' | 'case' | 'returning'

const LOCK_MS = 900
const SWIPE_PX = 40
/** Share of the hero height over which the laptop lid closes. */
const LID_TRAVEL = 0.62
const WHEEL_MIN = 18

/** Ignore upward scrolls at the top for this long after the page was still scrolling. */
const TOP_SETTLE_MS = 350

/** Size of the hero box, which excludes the page scrollbar. */
function measure(root: HTMLElement | null): Viewport {
  return {
    width: root?.clientWidth ?? window.innerWidth,
    height: root?.clientHeight ?? window.innerHeight,
    mobile: window.innerWidth <= MOBILE_MAX,
  }
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('input, textarea, select') !== null
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function present<T>(items: (T | null | undefined)[]): T[] {
  return items.filter((item): item is T => item != null)
}

export function Haldoren({ cases }: { cases: CaseStudy[] }) {
  const lastCase = cases.length - 1
  const [phase, setPhaseState] = useState<Phase>('hero')
  const [index, setIndexState] = useState(0)
  const [mobile, setMobile] = useState(false)
  const [pre, setPre] = useState(true)
  const [busy, setBusyState] = useState(false)
  const [offscreen, setOffscreen] = useState(false)
  const motionPaused = useMotionPaused() || offscreen

  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const plateRef = useRef<HTMLImageElement>(null)
  const cutRef = useRef<HTMLImageElement>(null)
  const transRef = useRef<HTMLVideoElement>(null)
  const casePlateRef = useRef<HTMLDivElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const flashRef = useRef<HTMLDivElement>(null)
  const shotRefs = useRef<(HTMLImageElement | null)[]>([])
  const wmRef = useRef<SVGSVGElement>(null)
  const mWmRef = useRef<SVGSVGElement>(null)
  const scriptRef = useRef<HTMLDivElement>(null)
  const mScriptRef = useRef<HTMLDivElement>(null)
  const badgeRef = useRef<HTMLDivElement>(null)
  const mBadgeRef = useRef<HTMLDivElement>(null)
  const tagRefs = useRef<(HTMLElement | null)[]>([])
  const hintRef = useRef<HTMLDivElement>(null)
  const ticketRef = useRef<HTMLDivElement>(null)
  const descRef = useRef<HTMLDivElement>(null)

  const phaseRef = useRef<Phase>('hero')
  const indexRef = useRef(0)
  const busyRef = useRef(false)
  const reducedRef = useRef(false)
  const transReadyRef = useRef(false)
  const enteredRef = useRef(false)
  const swayRef = useRef<Animation[]>([])
  const heroOutRef = useRef<Animation[]>([])
  const lockUntilRef = useRef(0)

  const setPhase = useCallback((next: Phase) => {
    phaseRef.current = next
    setPhaseState(next)
  }, [])

  const setBusy = useCallback((next: boolean) => {
    busyRef.current = next
    setBusyState(next)
  }, [])

  /* ---------------------------------------------------------------- camera */

  const applyPose = useCallback((mode: Mode): Pose | null => {
    const root = rootRef.current
    const frame = frameRef.current
    if (!root || !frame) return null

    const view = measure(root)
    const mob = isMobile(view)
    root.style.setProperty('--n', `${viewportUnit(view)}px`)

    let ticketHeight = 182
    let descHeight = 0
    if (mob) {
      ticketHeight = ticketRef.current?.offsetHeight ?? 182
      descHeight = descRef.current?.offsetHeight ?? 0
      root.style.setProperty('--th', `${ticketHeight}px`)
      root.style.setProperty(
        '--mbs',
        String((mBadgeRef.current?.parentElement?.offsetWidth ?? 156) / 582)
      )
    }

    const pose = computePose(mode, view, { ticketHeight, descHeight })
    frame.style.transform = `translate(${pose.x}px, ${pose.y}px) scale(${pose.s})`

    if (!mob && mode === 'hero') {
      const fit = fitHero(pose, view)
      const wm = wmRef.current
      const script = scriptRef.current
      const badge = badgeRef.current
      if (wm) {
        wm.style.left = `${fit.wmLeft}px`
        wm.style.width = `${fit.wmWidth}px`
      }
      if (script) script.style.left = `${fit.scriptLeft}px`
      if (badge) {
        badge.style.left = `${fit.badgeLeft}px`
        badge.style.top = `${fit.badgeTop}px`
      }
    }
    return pose
  }, [])

  const setGlide = useCallback((seconds: number) => {
    rootRef.current?.style.setProperty('--glide', `${seconds}s`)
    frameRef.current?.classList.add('glide')
  }, [])

  const stopGlide = useCallback(() => {
    frameRef.current?.classList.remove('glide')
  }, [])

  /* ---------------------------------------------------------------- hero pieces */

  const wordmarks = useCallback(() => present([wmRef.current, mWmRef.current]), [])
  const scripts = useCallback(() => present([scriptRef.current, mScriptRef.current]), [])
  const badges = useCallback(() => present([badgeRef.current, mBadgeRef.current]), [])

  const startSway = useCallback(() => {
    if (reducedRef.current) return
    swayRef.current.forEach((animation) => animation.cancel())
    swayRef.current = badges().map((badge) =>
      badge.animate([{ transform: 'rotate(-1.1deg)' }, { transform: 'rotate(1.1deg)' }], {
        duration: 3200,
        iterations: Infinity,
        direction: 'alternate',
        easing: 'ease-in-out',
      })
    )
  }, [badges])

  const heroIn = useCallback(async () => {
    const rm = reducedRef.current
    heroOutRef.current.forEach((animation) => animation.cancel())
    heroOutRef.current = []

    wordmarks().forEach((el) =>
      play(
        el,
        [
          { opacity: 0, transform: 'translateY(40px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 700 },
        rm
      )
    )
    scripts().forEach((el) =>
      play(
        el,
        [
          { opacity: 0, clipPath: 'inset(0 100% 0 0)' },
          { opacity: 1, clipPath: 'inset(0)' },
        ],
        { duration: 700, delay: 250, easing: 'cubic-bezier(.5,0,.3,1)' },
        rm
      )
    )
    const drops = badges().map((el) =>
      play(
        el,
        [
          { opacity: 0, transform: 'translateY(-110%) rotate(6deg)', offset: 0 },
          { opacity: 1, transform: 'translateY(0) rotate(-2deg)', offset: 0.7 },
          { opacity: 1, transform: 'rotate(0deg)', offset: 1 },
        ],
        { duration: 1100 },
        rm
      )
    )
    await Promise.all(drops.map(settled))
    drops.forEach((animation) => animation?.cancel())
    wordmarks().forEach(clearAnimations)
    scripts().forEach(clearAnimations)
    startSway()
  }, [badges, scripts, startSway, wordmarks])

  /* ---------------------------------------------------------------- entrance */

  const runEntrance = useCallback(() => {
    if (enteredRef.current) return
    enteredRef.current = true
    const rm = reducedRef.current
    const done: Animation[] = []
    const track = (animation: Animation | null) => {
      if (animation) done.push(animation)
      return animation
    }

    present(tagRefs.current).forEach((tag, i) =>
      track(
        play(
          tag,
          [
            { opacity: 0, transform: 'translateY(-40px) rotate(-4deg)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 700, delay: 120 + i * 80, easing: 'cubic-bezier(.3,1.5,.5,1)' },
          rm
        )
      )
    )

    wordmarks().forEach((el) =>
      track(
        play(
          el,
          [
            { opacity: 0, transform: 'translateY(60px)', clipPath: 'inset(100% 0 0 0)' },
            { opacity: 1, transform: 'none', clipPath: 'inset(0)' },
          ],
          { duration: 1100, delay: 260 },
          rm
        )
      )
    )

    scripts().forEach((el) =>
      track(
        play(
          el,
          [
            { opacity: 0, clipPath: 'inset(0 100% 0 0)' },
            { opacity: 1, clipPath: 'inset(0)' },
          ],
          { duration: 900, delay: 1050, easing: 'cubic-bezier(.5,0,.3,1)' },
          rm
        )
      )
    )

    track(
      play(hintRef.current, [{ opacity: 0 }, { opacity: 0.85 }], { duration: 600, delay: 1800 }, rm)
    )

    const drops = badges().map((el) =>
      play(
        el,
        [
          { opacity: 0, transform: 'translateY(-120%) rotate(8deg)', offset: 0 },
          { opacity: 1, transform: 'translateY(0) rotate(-3deg)', offset: 0.6 },
          { opacity: 1, transform: 'rotate(1.6deg)', offset: 0.8 },
          { opacity: 1, transform: 'rotate(0deg)', offset: 1 },
        ],
        { duration: 1500, delay: 700 },
        rm
      )
    )

    setPre(false)

    Promise.all([...done, ...drops].map(settled)).then(() => {
      done.forEach((animation) => animation.cancel())
      drops.forEach((animation) => animation?.cancel())
      startSway()
    })
  }, [badges, scripts, startSway, wordmarks])

  /* ---------------------------------------------------------------- case content */

  const caseIn = useCallback((first: boolean) => {
    const rm = reducedRef.current
    const ticket = ticketRef.current
    const desc = descRef.current
    clearAnimations(ticket)
    play(
      ticket,
      [
        { opacity: 0, transform: 'translateY(-60px) rotate(-6deg)', offset: 0 },
        { opacity: 1, transform: 'translateY(6px) rotate(1.2deg)', offset: 0.7 },
        { opacity: 1, transform: 'none', offset: 1 },
      ],
      { duration: 800, delay: first ? 150 : 0 },
      rm
    )
    Array.from(desc?.children ?? []).forEach((child, k) => {
      clearAnimations(child)
      play(
        child,
        [
          { opacity: 0, transform: 'translateY(14px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 600, delay: (first ? 250 : 80) + k * 70 },
        rm
      )
    })
  }, [])

  const caseOut = useCallback((): Promise<void> => {
    const rm = reducedRef.current
    const ticket = play(
      ticketRef.current,
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(-40px) rotate(4deg)' },
      ],
      { duration: 380, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' },
      rm
    )
    const kids = Array.from(descRef.current?.children ?? []).map((child, k) =>
      play(
        child,
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateY(-10px)' },
        ],
        { duration: 300, delay: k * 40, fill: 'forwards' },
        rm
      )
    )
    return Promise.all([ticket, ...kids].map(settled)).then(() => undefined)
  }, [])

  const flash = useCallback((peak: number, duration: number) => {
    play(
      flashRef.current,
      [{ opacity: 0 }, { opacity: peak }, { opacity: 0 }],
      { duration, easing: 'ease-out' },
      reducedRef.current
    )
  }, [])

  /* ---------------------------------------------------------------- hero to laptop */

  const arriveCase = useCallback(async () => {
    const rm = reducedRef.current
    setPhase('case')
    plateRef.current?.style.setProperty('visibility', 'hidden')
    cutRef.current?.style.setProperty('opacity', '0')
    // A previous return to the hero leaves a finished fade-out on the screen; drop it first.
    clearAnimations(screenRef.current)
    if (screenRef.current) screenRef.current.style.opacity = '1'
    flash(0.55, 600)

    const first = shotRefs.current[0]
    clearAnimations(first)
    play(
      first,
      [
        { opacity: 0, transform: 'scale(1.06)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 700 },
      rm
    )
    caseIn(true)

    await wait(rm ? 0 : 700)
    setBusy(false)
    stopGlide()
  }, [caseIn, flash, setBusy, setPhase, stopGlide])

  const toCase = useCallback(async () => {
    if (busyRef.current || phaseRef.current !== 'hero') return
    setBusy(true)
    const rm = reducedRef.current

    const out = (el: Element, transform: string) =>
      play(
        el,
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform },
        ],
        { duration: 380, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' },
        rm
      )

    swayRef.current.forEach((animation) => animation.cancel())
    swayRef.current = []
    heroOutRef.current = present([
      ...wordmarks().map((el) => out(el, 'translateY(-40px)')),
      ...scripts().map((el) =>
        play(
          el,
          [{ opacity: 1 }, { opacity: 0 }],
          { duration: 380, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' },
          rm
        )
      ),
      ...badges().map((el) => out(el, 'translateY(-110%) rotate(-6deg)')),
    ])
    await wait(rm ? 0 : 330)

    const clip = transRef.current
    setPhase('diving')

    if (rm || !clip || !transReadyRef.current) {
      // No camera clip: push into the laptop with a scaled cross fade between the two photos.
      setGlide(1.2)
      applyPose('case')
      const push = 'cubic-bezier(.65,0,.35,1)'
      ;[plateRef.current, cutRef.current].forEach((layer) => {
        if (!layer) return
        layer.style.transformOrigin = '65% 79%'
        play(
          layer,
          [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(1.22)' },
          ],
          { duration: 1000, easing: push, fill: 'forwards' },
          rm
        )
      })
      const casePlate = casePlateRef.current
      clearAnimations(casePlate)
      play(
        casePlate,
        [
          { opacity: 0, transform: 'scale(0.9)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 1000, delay: 200, easing: push },
        rm
      )
      await wait(rm ? 0 : 1250)
      await arriveCase()
      return
    }

    clip.currentTime = 0
    clip.style.opacity = '1'
    await nextFrames(2)
    plateRef.current?.style.setProperty('visibility', 'hidden')
    play(
      cutRef.current,
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: 260, easing: 'ease-out', fill: 'forwards' },
      false
    )

    setGlide(1.6)
    applyPose('case')

    await new Promise<void>((resolve) => {
      const safety = window.setTimeout(resolve, 4500)
      const tick = () => {
        const duration = clip.duration || 5.04
        const p = clip.currentTime / duration
        clip.playbackRate = Math.max(1.2, 1.8 + 2.4 * Math.sin(Math.PI * Math.min(p * 1.08, 1)))
        if (clip.ended || p >= 0.995) {
          window.clearTimeout(safety)
          resolve()
          return
        }
        requestAnimationFrame(tick)
      }
      clip
        .play()
        .then(() => requestAnimationFrame(tick))
        .catch(() => {
          window.clearTimeout(safety)
          resolve()
        })
    })

    clip.pause()
    const casePlate = casePlateRef.current
    clearAnimations(casePlate)
    if (casePlate) casePlate.style.opacity = '1'
    clip.style.opacity = '0'
    await arriveCase()
  }, [applyPose, arriveCase, badges, scripts, setBusy, setGlide, setPhase, wordmarks])

  /* ---------------------------------------------------------------- cases */

  const swapTo = useCallback(
    async (target: number) => {
      if (busyRef.current || phaseRef.current !== 'case') return
      setBusy(true)
      const rm = reducedRef.current
      const previous = indexRef.current
      const oldShot = shotRefs.current[previous]

      await Promise.all([
        caseOut(),
        settled(
          play(oldShot, [{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }, rm)
        ),
      ])
      flash(0.35, 420)

      flushSync(() => setIndexState(target))
      indexRef.current = target

      if (isMobile(measure(rootRef.current))) {
        setGlide(0.5)
        applyPose('case')
      }

      const next = shotRefs.current[target]
      clearAnimations(next)
      play(
        next,
        [
          { opacity: 0, transform: 'scale(1.04)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 500 },
        rm
      )
      caseIn(false)

      await wait(rm ? 0 : 520)
      stopGlide()
      setBusy(false)
    },
    [applyPose, caseIn, caseOut, flash, setBusy, setGlide, stopGlide]
  )

  const toHero = useCallback(async () => {
    if (busyRef.current || phaseRef.current !== 'case') return
    setBusy(true)
    const rm = reducedRef.current

    void caseOut()
    const screen = screenRef.current
    clearAnimations(screen)
    play(screen, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }, rm)

    setPhase('returning')
    setGlide(0.9)
    applyPose('hero')

    const plate = plateRef.current
    const cut = cutRef.current
    const casePlate = casePlateRef.current
    if (plate) plate.style.removeProperty('visibility')
    clearAnimations(cut)
    if (cut) cut.style.removeProperty('opacity')
    play(cut, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 150 }, rm)

    clearAnimations(casePlate)
    play(
      casePlate,
      [
        { opacity: 1, filter: 'blur(0px)' },
        { opacity: 0, filter: 'blur(12px)' },
      ],
      { duration: 800, easing: 'cubic-bezier(.65,0,.35,1)' },
      rm
    )
    clearAnimations(plate)
    play(
      plate,
      [
        { transform: 'scale(1.12)', filter: 'blur(8px)' },
        { transform: 'scale(1)', filter: 'blur(0px)' },
      ],
      { duration: 900 },
      rm
    )

    await wait(rm ? 0 : 250)
    await heroIn()
    await wait(rm ? 0 : 750)
    setPhase('hero')
    stopGlide()
    setBusy(false)
  }, [applyPose, caseOut, heroIn, setBusy, setGlide, setPhase, stopGlide])

  const goToSection = useCallback((id: string) => {
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: reducedRef.current ? 'auto' : 'smooth', block: 'start' })
  }, [])

  const next = useCallback(() => {
    if (indexRef.current >= lastCase) goToSection('about')
    else void swapTo(indexRef.current + 1)
  }, [goToSection, lastCase, swapTo])

  const prev = useCallback(() => {
    if (indexRef.current === 0) {
      void toHero()
      return
    }
    void swapTo(indexRef.current - 1)
  }, [swapTo, toHero])

  const forward = useCallback(() => {
    if (phaseRef.current === 'hero') void toCase()
    else if (phaseRef.current === 'case') next()
  }, [next, toCase])

  const backward = useCallback(() => {
    if (phaseRef.current === 'case') prev()
  }, [prev])

  const actions = useRef({ forward, backward, next, prev })
  actions.current = { forward, backward, next, prev }

  /* ---------------------------------------------------------------- lifecycle */

  useLayoutEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedRef.current = mq.matches
    setMobile(isMobile(measure(rootRef.current)))
    applyPose('hero')
  }, [applyPose])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => {
      reducedRef.current = event.matches
    }
    mq.addEventListener('change', onChange)

    const onResize = () => {
      stopGlide()
      setMobile(isMobile(measure(rootRef.current)))
      const mode: Mode =
        phaseRef.current === 'hero' || phaseRef.current === 'returning' ? 'hero' : 'case'
      applyPose(mode)
    }
    window.addEventListener('resize', onResize)
    return () => {
      mq.removeEventListener('change', onChange)
      window.removeEventListener('resize', onResize)
    }
  }, [applyPose, stopGlide])

  /* Entrance waits for fonts and the hero photo, with a failsafe. */
  useEffect(() => {
    const plate = plateRef.current
    const imageReady = new Promise<void>((resolve) => {
      if (!plate || plate.complete) {
        resolve()
        return
      }
      plate.addEventListener('load', () => resolve(), { once: true })
      plate.addEventListener('error', () => resolve(), { once: true })
    })
    const start = () => requestAnimationFrame(runEntrance)
    Promise.race([Promise.all([document.fonts.ready, imageReady]), wait(2500)]).then(start)
    const failsafe = window.setTimeout(runEntrance, 4000)
    return () => window.clearTimeout(failsafe)
  }, [runEntrance])

  /* The transition clip has one keyframe, so it is fetched whole to make seeking instant. */
  useEffect(() => {
    let objectUrl: string | null = null
    let cancelled = false
    const clip = transRef.current
    const clipUrl = TRANSITION_CLIP
    if (!clipUrl || !clip) return

    fetch(clipUrl)
      .then((response) => {
        if (!response.ok) throw new Error('clip request failed')
        return response.blob()
      })
      .then((blob) => {
        if (cancelled || !clip) return
        objectUrl = URL.createObjectURL(blob)
        clip.src = objectUrl
      })
      .catch(() => {
        if (!cancelled && clip) clip.src = clipUrl
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [])

  /* Decorative loops stop while the hero is scrolled out of view. */
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const observer = new IntersectionObserver(([entry]) => setOffscreen(!entry.isIntersecting))
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  /*
   * The hero takes scroll input only at the very top of the page, and only when it has a step to
   * play. Everything else is left to native scrolling, so the sections below are reachable.
   */
  useEffect(() => {
    let touchStart: { x: number; y: number; atTop: boolean } | null = null
    let lastScrollAt = 0

    const atTop = () => window.scrollY <= 0
    const locked = () => Date.now() < lockUntilRef.current
    const lock = () => {
      lockUntilRef.current = Date.now() + LOCK_MS
    }

    /** Whether the hero has something to do in this direction. */
    const wants = (down: boolean) => {
      if (!atTop()) return false
      if (busyRef.current) return true
      if (phaseRef.current === 'hero') return down
      return down ? indexRef.current < lastCase : true
    }

    /** Folds the laptop lid as the hero scrolls away, and opens it again on the way back. */
    const updateLid = () => {
      const root = rootRef.current
      if (!root) return
      const closing = phaseRef.current === 'case' && !reducedRef.current
      const progress = closing ? window.scrollY / (root.clientHeight * LID_TRAVEL) : 0
      root.style.setProperty('--lid', Math.min(1, Math.max(0, progress)).toFixed(4))
    }

    const onScroll = () => {
      lastScrollAt = Date.now()
      updateLid()
    }

    let lastWheelAt = 0
    let lastWheelSize = 0
    let lastStepAt = 0

    /** Tells a new wheel gesture from the fading momentum of the previous one. */
    const isFreshWheel = (size: number) => {
      const now = Date.now()
      const fresh = now - lastWheelAt > 160 || (size >= 40 && size >= lastWheelSize)
      lastWheelAt = now
      lastWheelSize = size
      return fresh
    }

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.deltaY === 0) return
      const down = event.deltaY > 0
      const fresh = isFreshWheel(Math.abs(event.deltaY))
      if (!wants(down)) {
        // Momentum left over from the last project must not carry the page away from it.
        if (atTop() && !fresh && Date.now() - lastStepAt < 2500) event.preventDefault()
        return
      }
      event.preventDefault()
      if (!fresh || Math.abs(event.deltaY) < WHEEL_MIN || locked() || busyRef.current) return
      if (!down && Date.now() - lastScrollAt < TOP_SETTLE_MS) return
      lock()
      lastStepAt = Date.now()
      if (down) actions.current.forward()
      else actions.current.backward()
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return
      if (
        event.key === ' ' &&
        event.target instanceof Element &&
        event.target.closest('a, button')
      ) {
        return
      }
      const down = ['ArrowDown', 'PageDown', ' '].includes(event.key)
      const up = ['ArrowUp', 'PageUp'].includes(event.key)
      if (down || up) {
        if (!wants(down)) return
        event.preventDefault()
        if (down) actions.current.forward()
        else actions.current.backward()
        return
      }
      if (!atTop() || phaseRef.current !== 'case') return
      if (event.key === 'ArrowRight') actions.current.next()
      if (event.key === 'ArrowLeft') actions.current.backward()
    }

    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0]
      // A finger on the badge drags the badge, not the page.
      const onBadge = event.target instanceof Element && event.target.closest('.hd-hit') !== null
      touchStart =
        touch && event.touches.length === 1 && !onBadge
          ? { x: touch.clientX, y: touch.clientY, atTop: atTop() }
          : null
    }

    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (!touchStart?.atTop || !touch || !event.cancelable) return
      // The first move can report no travel yet. Treat it as a swipe up, because cancelling it
      // would block native scrolling for the whole gesture.
      if (wants(touch.clientY <= touchStart.y)) event.preventDefault()
    }

    const onTouchEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0]
      const start = touchStart
      touchStart = null
      if (!start?.atTop || !touch || !atTop() || locked()) return
      const dx = touch.clientX - start.x
      const dy = touch.clientY - start.y

      if (Math.abs(dy) >= Math.abs(dx)) {
        if (Math.abs(dy) < SWIPE_PX || !wants(dy < 0)) return
        lock()
        if (dy < 0) actions.current.forward()
        else actions.current.backward()
      } else if (Math.abs(dx) >= SWIPE_PX && phaseRef.current === 'case') {
        lock()
        if (dx < 0) actions.current.next()
        else actions.current.backward()
      }
    }

    updateLid()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [lastCase])

  /* ---------------------------------------------------------------- render */

  const inCase = phase === 'diving' || phase === 'case'
  const current = cases[index]
  const isLast = index === lastCase
  const preClass = pre ? 'pre' : ''
  const setTag = (slot: number) => (el: HTMLElement | null) => {
    tagRefs.current[slot] = el
  }

  return (
    <MotionPauseScope when={offscreen}>
      <section
        id="home"
        ref={rootRef}
        className={`hd${phase === 'case' ? ' is-case' : ''}${busy ? ' busy' : ''}`}
      >
        <div ref={stageRef} className={`hd-stage${inCase ? ' m-case' : ''}`}>
          <div
            ref={frameRef}
            className={`hd-frame ${mobile ? 'm-fade' : 'd-fade'}${inCase ? ' m-case' : ''}`}
          >
            <img
              ref={plateRef}
              className="hd-plate"
              src={ASSETS.plate}
              alt="Prince Owusu in a black leather jacket, on a retro phone and holding an open laptop"
              decoding="async"
              fetchPriority="high"
            />
            {!motionPaused && (
              <div className="hd-dust" aria-hidden="true">
                <Particles
                  className="absolute inset-0"
                  particleCount={110}
                  particleSpread={11}
                  speed={0.06}
                  particleColors={['#ffffff', '#cfeee0']}
                  alphaParticles
                  particleBaseSize={70}
                  sizeRandomness={1}
                  cameraDistance={20}
                  moveParticlesOnHover={false}
                  disableRotation
                />
              </div>
            )}
            <Wordmark
              ref={wmRef}
              gradientId="hd-wm-grad"
              className={`hd-wm ${preClass}`}
              variant="frame"
            />
            <img ref={cutRef} className="hd-cut" src={ASSETS.cut} alt="" decoding="async" />
            <Badge ref={badgeRef} />
            <div ref={scriptRef} className={`hd-script ${preClass}`} aria-hidden="true">
              {IDENTITY.role}
            </div>
            <video
              ref={transRef}
              className="hd-trans"
              muted
              playsInline
              preload="auto"
              aria-hidden="true"
              onLoadedData={() => {
                transReadyRef.current = true
              }}
            />
            <div ref={casePlateRef} className="hd-laptop">
              <img className="hd-laptop-base" src={ASSETS.laptopBase} alt="" decoding="async" />
              <div className="hd-lid">
                <img src={ASSETS.laptopLid} alt="" decoding="async" />
                <div ref={screenRef} className="hd-screen">
                  {cases.map((study, i) => (
                    <img
                      key={study.id}
                      ref={(el) => {
                        shotRefs.current[i] = el
                      }}
                      src={study.image}
                      alt={`${study.title} homepage`}
                      decoding="async"
                    />
                  ))}
                  <div ref={flashRef} className="hd-flash" />
                </div>
                {current.url ? (
                  <a
                    className="hd-screen-hit"
                    href={current.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open the live ${current.title} site in a new tab`}
                  />
                ) : null}
              </div>
              <div className="hd-lid-edge" />
            </div>
          </div>
        </div>

        <div className="hd-ui">
          <Wordmark
            ref={mWmRef}
            gradientId="hd-mwm-grad"
            className={`hd-mwm hd-m ${preClass}`}
            variant="mobile"
          />
          <div ref={mScriptRef} className={`hd-mscript hd-m ${preClass}`} aria-hidden="true">
            {IDENTITY.role}
          </div>
          <div className="hd-mbadge hd-m">
            <Badge ref={mBadgeRef} />
          </div>

          <h1 className="sr-only">Prince Owusu, software developer portfolio</h1>

          <div ref={setTag(0)} className={`hd-slot hd-t1 ${preClass}`}>
            <button type="button" className="hd-tag" onClick={() => void toHero()}>
              my studio
            </button>
          </div>
          <div ref={setTag(1)} className={`hd-slot hd-t2 ${preClass}`}>
            <button
              type="button"
              className="hd-tag"
              onClick={() => {
                if (phaseRef.current === 'case') goToSection('projects')
                else void toCase()
              }}
            >
              portfolio
            </button>
          </div>
          <div ref={setTag(2)} className={`hd-slot hd-t3 ${preClass}`}>
            <a
              href="#contact"
              className="hd-tag"
              onClick={(event) => {
                event.preventDefault()
                // On small screens the form sits below the contact details, so go straight to it.
                goToSection(mobile ? 'contact-form' : 'contact')
              }}
            >
              contacts
            </a>
          </div>
          <div ref={setTag(3)} className={`hd-slot hd-t4 ${preClass}`}>
            <ElectricBorder
              color="#cfeee0"
              speed={0.8}
              chaos={0.05}
              borderRadius={4}
              compact={mobile}
            >
              <a
                href={CONTACT.whatsapp}
                className="hd-tag"
                target="_blank"
                rel="noopener noreferrer"
              >
                discuss a project
              </a>
            </ElectricBorder>
          </div>

          <button type="button" className="hd-logo" onClick={() => void toHero()}>
            {IDENTITY.name}
          </button>

          <div ref={hintRef} className={`hd-hint ${preClass}`}>
            <span className="line" aria-hidden="true" />
            scroll into the work
          </div>

          <div ref={ticketRef} className="hd-ticket" aria-live="polite">
            <i className="hd-hole a" />
            <i className="hd-hole b" />
            <i className="hd-hole c" />
            <i className="hd-hole d" />
            <h2 style={{ '--chars': current.title.length } as CSSProperties}>{current.title}</h2>
            <div className="hd-rows">
              {current.rows.map((row) => (
                <div key={row}>{row}</div>
              ))}
            </div>
          </div>

          <div ref={descRef} className="hd-desc">
            <div className="k">{current.key}</div>
            <p>{current.text}</p>
            {cases.length > 1 && (
              <div className="num">
                {pad2(index + 1)} / {pad2(cases.length)}
              </div>
            )}
          </div>

          <button
            type="button"
            className="hd-case-btn prev"
            onClick={() => actions.current.prev()}
          >
            <span className="c">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19 12H5M11 6l-6 6 6 6" />
              </svg>
            </span>
            <span>
              {index === 0 ? 'back to' : 'previous'} <br />
              {index === 0 ? 'studio' : 'project'}
            </span>
          </button>
          <button type="button" className="hd-case-btn next" onClick={() => actions.current.next()}>
            <ElectricBorder color="#cfeee0" speed={0.8} chaos={0.05} borderRadius={999} compact>
              <span className="c">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={isLast ? 'M12 5v14M6 13l6 6 6-6' : 'M5 12h14M13 6l6 6-6 6'} />
                </svg>
              </span>
            </ElectricBorder>
            <span>
              {isLast ? 'see' : 'next'} <br />
              {isLast ? 'more' : 'project'}
            </span>
          </button>
        </div>
      </section>
    </MotionPauseScope>
  )
}
