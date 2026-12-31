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
import { ASSETS, CONTACT, IDENTITY, PRESENT, TURN_CLIP, type CaseStudy } from './data'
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
import { HANDOVER, PRESENT_KEYFRAMES, PRESENT_MS } from './present'
import { Wordmark } from './Wordmark'

const Particles = dynamic(() => import('@/components/Particles'), { ssr: false })

type Phase = 'hero' | 'diving' | 'case' | 'returning'

const LOCK_MS = 400
const SWIPE_PX = 24
/** Scroll distance per project, and the extra pinned distance after the last one, in hero heights. */
const STEP = 0.46
const TAIL = 0.22
/** The lid starts folding just after the last project and is shut while the hero leaves. */
const LID_START = 0.05
const LID_LENGTH = 0.7
/** How quickly the picture catches up with the scroll position. Higher is tighter. */
const FOLLOW = 14
/** Point in the turning clip, from 0 to 1, at which the laptop has landed. */
const CLIP_LANDED = 0.8
/** Duration of the slide from one project to the next. */
const GLIDE_MS = 700
/** Without scrolling for this long, a half finished change of project completes by itself. */
const IDLE_MS = 160

function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

function smoothstep(value: number): number {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - 2 * t)
}
/** Wheel distance that counts as one scroll. Small enough for a gentle trackpad push. */
const WHEEL_TRAVEL = 12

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
  const roomRef = useRef<HTMLImageElement>(null)
  const skyRef = useRef<HTMLImageElement>(null)
  const personRef = useRef<HTMLImageElement>(null)
  const fingersRef = useRef<HTMLImageElement>(null)
  const lidRef = useRef<HTMLImageElement>(null)
  const deckRef = useRef<HTMLImageElement>(null)
  const casePlateRef = useRef<HTMLDivElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const wmRef = useRef<SVGSVGElement>(null)
  const mWmRef = useRef<SVGSVGElement>(null)
  const scriptRef = useRef<HTMLDivElement>(null)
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
  /** Smoothed scroll state: position in the project strip, and how far the lid is closed. */
  const viewRef = useRef({ position: 0, lid: 0, frame: 0, lastScrollAt: 0 })
  const captionBusyRef = useRef(false)
  /** Set while a button scrolls past the hero, so passing through it does not start the dive. */
  const jumpingRef = useRef(false)
  /** Set while the page slides from one project to the next. */
  const glidingRef = useRef(false)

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
      // Small screens place the signature in the stylesheet.
      scriptRef.current?.style.removeProperty('left')
      scriptRef.current?.style.removeProperty('--fit')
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
      if (script) {
        script.style.left = `${fit.scriptLeft}px`
        script.style.setProperty('--fit', String(fit.scriptScale))
      }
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
  const scripts = useCallback(() => present([scriptRef.current]), [])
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
    // Visitors may already be on their way back into the laptop.
    if (heroOutRef.current.length > 0) return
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
      if (heroOutRef.current.length === 0) startSway()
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

  /* ---------------------------------------------------------------- scroll to projects */

  /** Where the strip and the lid belong for the current scroll position. */
  const target = useCallback(
    (idle = false) => {
      const height = rootRef.current?.clientHeight ?? window.innerHeight
      const position = Math.min(lastCase, Math.max(0, window.scrollY / (height * STEP)))
      const beyond = window.scrollY / height - lastCase * STEP - LID_START
      return {
        position: idle || reducedRef.current ? Math.round(position) : position,
        lid: reducedRef.current ? 0 : smoothstep(beyond / LID_LENGTH),
      }
    },
    [lastCase]
  )

  const place = useCallback((next: { position: number; lid: number }) => {
    viewRef.current.position = next.position
    viewRef.current.lid = next.lid
    if (stripRef.current) {
      stripRef.current.style.transform = `translate3d(0, ${-next.position * 100}%, 0)`
    }
    rootRef.current?.style.setProperty('--lid', next.lid.toFixed(4))
  }, [])

  /** Swaps ticket and description, always ending on the project that is on the screen. */
  const syncCaption = useCallback(async () => {
    if (captionBusyRef.current) return
    captionBusyRef.current = true
    for (;;) {
      const wanted = Math.round(viewRef.current.position)
      if (phaseRef.current !== 'case' || wanted === indexRef.current) break
      await caseOut()
      if (phaseRef.current !== 'case') break
      const latest = Math.round(viewRef.current.position)
      indexRef.current = latest
      flushSync(() => setIndexState(latest))
      caseIn(false)
      await wait(reducedRef.current ? 0 : 220)
    }
    captionBusyRef.current = false
  }, [caseIn, caseOut])

  /** Eases the picture towards the scroll position until both agree. */
  const follow = useCallback(() => {
    const view = viewRef.current
    if (view.frame) return
    let last = performance.now()

    const tick = (now: number) => {
      view.frame = 0
      if (phaseRef.current !== 'case') return
      const idle = Date.now() - view.lastScrollAt > IDLE_MS
      const goal = target(idle)
      const share = reducedRef.current
        ? 1
        : 1 - Math.exp((-FOLLOW * Math.min(50, now - last)) / 1000)
      last = now
      const near =
        Math.abs(goal.position - view.position) < 0.001 && Math.abs(goal.lid - view.lid) < 0.001
      place(
        near
          ? goal
          : {
              position: view.position + (goal.position - view.position) * share,
              lid: view.lid + (goal.lid - view.lid) * share,
            }
      )
      void syncCaption()
      if (!near || !idle) view.frame = requestAnimationFrame(tick)
    }
    view.frame = requestAnimationFrame(tick)
  }, [place, syncCaption, target])

  /* ---------------------------------------------------------------- hero to laptop */

  const arriveCase = useCallback(async () => {
    const rm = reducedRef.current
    place(target())
    setPhase('case')
    plateRef.current?.style.setProperty('visibility', 'hidden')
    clearAnimations(cutRef.current)
    cutRef.current?.style.setProperty('opacity', '0')
    // A previous return to the hero leaves a finished fade-out on the screen; drop it first.
    clearAnimations(screenRef.current)
    if (screenRef.current) screenRef.current.style.opacity = '1'
    // The display lights up.
    play(screenRef.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }, rm)

    caseIn(true)

    await wait(rm ? 0 : 120)
    setBusy(false)
    stopGlide()
    follow()
  }, [caseIn, follow, place, setBusy, setPhase, stopGlide, target])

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
    const clip = transRef.current
    const actors = present([
      personRef.current,
      fingersRef.current,
      lidRef.current,
      deckRef.current,
      skyRef.current,
      roomRef.current,
    ])
    const ready = transReadyRef.current && actors.every((layer) => layer.complete)
    if (rm || !ready) await wait(rm ? 0 : 330)
    setPhase('diving')

    if (rm || !clip || !ready) {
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

    // Swap the photo for its layers, which look the same until they move.
    clip.currentTime = 0
    const root = rootRef.current
    // A data attribute, because React rewrites the class list while the move runs.
    if (root) root.dataset.presenting = ''
    const casePlate = casePlateRef.current
    clearAnimations(casePlate)
    // Barely visible, so the browser has the laptop photo painted before it is needed.
    if (casePlate) casePlate.style.opacity = '0.002'
    await nextFrames(1)
    plateRef.current?.style.setProperty('visibility', 'hidden')
    // A finished fade from an earlier return would keep this copy of the person visible.
    clearAnimations(cutRef.current)
    cutRef.current?.style.setProperty('opacity', '0')

    const run = (element: Element | null, keyframes: Keyframe[]) =>
      play(element, keyframes, { duration: PRESENT_MS, easing: 'linear' }, false)
    run(personRef.current, PRESENT_KEYFRAMES.person)
    run(fingersRef.current, PRESENT_KEYFRAMES.person)
    const lidMove = run(lidRef.current, PRESENT_KEYFRAMES.lid)
    run(deckRef.current, PRESENT_KEYFRAMES.deck)
    run(roomRef.current, [
      { opacity: 1 },
      { opacity: 1, offset: 0.6 },
      { opacity: 0, offset: 0.95 },
      { opacity: 0 },
    ])
    run(skyRef.current, [
      { opacity: 0 },
      { opacity: 0, offset: 0.2 },
      { opacity: 1, offset: 0.75 },
      { opacity: 1 },
    ])
    setGlide(2)
    applyPose('case')

    await wait(PRESENT_MS * HANDOVER)
    await settled(
      play(
        clip,
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: PRESENT_MS * (1 - HANDOVER), easing: 'linear' },
        false
      )
    )
    await settled(lidMove)

    await new Promise<void>((resolve) => {
      const safety = window.setTimeout(resolve, 4500)
      const tick = () => {
        const duration = clip.duration || 2.5
        const p = clip.currentTime / duration
        // Starts and lands gently, and turns fastest in the middle.
        clip.playbackRate = 1 + 1.3 * Math.sin(Math.PI * Math.min(p, 1))
        // The rest of the clip only shows the laptop standing still.
        if (clip.ended || p >= CLIP_LANDED) {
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

    await settled(
      play(casePlate, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'linear' }, false)
    )
    if (casePlate) casePlate.style.opacity = '1'
    clearAnimations(casePlate)
    await nextFrames(2)
    clip.pause()
    clearAnimations(clip)
    if (root) delete root.dataset.presenting
    for (const layer of actors) clearAnimations(layer)
    await arriveCase()
  }, [applyPose, arriveCase, badges, scripts, setBusy, setGlide, setPhase, wordmarks])

  /* ---------------------------------------------------------------- cases */

  /** Shows the laptop without the dive, for visitors who arrive from below the hero. */
  const showCaseNow = useCallback(() => {
    swayRef.current.forEach((animation) => animation.cancel())
    swayRef.current = []
    heroOutRef.current = present(
      [...wordmarks(), ...scripts(), ...badges()].map((el) =>
        play(el, [{ opacity: 0 }, { opacity: 0 }], { fill: 'forwards' }, true)
      )
    )
    setPhase('case')
    stopGlide()
    applyPose('case')
    plateRef.current?.style.setProperty('visibility', 'hidden')
    clearAnimations(cutRef.current)
    cutRef.current?.style.setProperty('opacity', '0')
    for (const layer of [casePlateRef.current, screenRef.current]) {
      clearAnimations(layer)
      if (layer) layer.style.opacity = '1'
    }
    place(target())
    const shown = Math.round(viewRef.current.position)
    indexRef.current = shown
    setIndexState(shown)
    caseIn(false)
    follow()
  }, [applyPose, badges, caseIn, follow, place, scripts, setPhase, stopGlide, target, wordmarks])

  const toHero = useCallback(async () => {
    if (busyRef.current || phaseRef.current !== 'case') return
    setBusy(true)
    const rm = reducedRef.current

    // The hero is pinned here, so going to the top of the page is not visible.
    window.scrollTo({ top: 0, behavior: 'instant' })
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

    clearAnimations(casePlate)
    casePlate?.style.removeProperty('opacity')
    play(
      casePlate,
      [
        { opacity: 1, filter: 'blur(0px)' },
        { opacity: 0, filter: 'blur(12px)' },
      ],
      { duration: 800, easing: 'cubic-bezier(.65,0,.35,1)' },
      rm
    )
    // Both layers show the same person, so they have to move as one.
    for (const layer of [plate, cut]) {
      clearAnimations(layer)
      layer?.style.removeProperty('transform-origin')
      play(
        layer,
        [
          { transform: 'scale(1.12)', filter: 'blur(8px)' },
          { transform: 'scale(1)', filter: 'blur(0px)' },
        ],
        { duration: 900 },
        rm
      )
    }

    await wait(rm ? 0 : 250)
    void heroIn()
    await wait(rm ? 0 : 650)
    indexRef.current = 0
    setIndexState(0)
    setPhase('hero')
    stopGlide()
    setBusy(false)
  }, [applyPose, caseOut, heroIn, setBusy, setGlide, setPhase, stopGlide])

  const goToSection = useCallback((id: string) => {
    jumpingRef.current = true
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: reducedRef.current ? 'auto' : 'smooth', block: 'start' })
  }, [])

  /** Page position at which a project fills the laptop screen. */
  const stopFor = useCallback((project: number) => {
    const height = rootRef.current?.clientHeight ?? window.innerHeight
    return Math.round(project * height * STEP)
  }, [])

  /** Slides the page to a project. Ignored while another slide is running. */
  const glideTo = useCallback(
    (project: number) => {
      if (glidingRef.current) return
      const from = window.scrollY
      const to = stopFor(project)
      if (reducedRef.current || from === to) {
        window.scrollTo({ top: to, behavior: 'instant' })
        return
      }
      glidingRef.current = true
      const start = performance.now()
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / GLIDE_MS)
        window.scrollTo({ top: from + (to - from) * easeInOut(t), behavior: 'instant' })
        if (t < 1) requestAnimationFrame(tick)
        else glidingRef.current = false
      }
      requestAnimationFrame(tick)
    },
    [stopFor]
  )

  /** Moves one project on or back, and leaves the sequence at either end. */
  const step = useCallback(
    (direction: 1 | -1) => {
      if (glidingRef.current) return
      const to = Math.round(target().position) + direction
      if (to > lastCase) goToSection('about')
      else if (to < 0) void toHero()
      else glideTo(to)
    },
    [glideTo, goToSection, lastCase, target, toHero]
  )

  const actions = useRef({ step, glideTo, stopFor, toCase, toHero, showCaseNow, follow })
  actions.current = { step, glideTo, stopFor, toCase, toHero, showCaseNow, follow }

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

  /* The clip is fetched whole, so the move never waits for the network halfway. */
  useEffect(() => {
    let objectUrl: string | null = null
    let cancelled = false
    const clip = transRef.current
    if (!clip) return

    fetch(TURN_CLIP)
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
        if (!cancelled && clip) clip.src = TURN_CLIP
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
   * While the projects are on the laptop, one scroll gesture moves one project. The page scrolls
   * freely again after the last one, which folds the lid. At the very top the same gestures play
   * the dive into the laptop and the way back out.
   */
  useEffect(() => {
    let touchStart: { x: number; y: number; done: boolean } | null = null
    let settle = 0
    /** True once the page has scrolled past the last project. */
    let below = window.scrollY > actions.current.stopFor(lastCase) + 1
    /** The wheel gesture in progress: its latest event, distance so far, and whether it was used. */
    const wheel = { at: 0, size: 0, travel: 0, used: false }
    let lastStepAt = 0

    const atTop = () => window.scrollY <= 0
    const locked = () => Date.now() < lockUntilRef.current
    const enter = (down: boolean) => {
      if (busyRef.current || locked()) return
      lockUntilRef.current = Date.now() + LOCK_MS
      if (down) void actions.current.toCase()
      else void actions.current.toHero()
    }

    /** Whether a gesture in this direction belongs to the hero instead of the page. */
    const wants = (down: boolean) => {
      if (busyRef.current || glidingRef.current) return true
      if (phaseRef.current === 'hero') return atTop() && down
      if (phaseRef.current !== 'case') return true
      const last = actions.current.stopFor(lastCase)
      return down ? window.scrollY < last - 1 : window.scrollY <= last + 1
    }

    const move = (down: boolean) => {
      if (busyRef.current || glidingRef.current) return
      if (phaseRef.current === 'hero' || (!down && atTop())) {
        enter(down)
        return
      }
      lastStepAt = Date.now()
      actions.current.step(down ? 1 : -1)
    }

    /** Follows the wheel, and tells a new gesture from the fading momentum of the previous one. */
    const readWheel = (event: WheelEvent) => {
      // Some browsers report lines or pages instead of pixels.
      const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? window.innerHeight : 1
      const size = Math.abs(event.deltaY) * unit
      const pause = event.timeStamp - wheel.at
      const pushed = wheel.used && size >= 40 && size >= wheel.size
      if (pause > 380 || (pause > 120 && !wheel.used) || pushed) {
        wheel.travel = 0
        wheel.used = false
      }
      wheel.at = event.timeStamp
      wheel.size = size
      wheel.travel += size
    }

    /** Keeps the scene right when the page is scrolled past the hero without the dive. */
    const reconcile = () => {
      if (phaseRef.current !== 'hero' || busyRef.current || atTop()) return
      const track = trackRef.current
      if (!track) return
      if (window.scrollY >= track.offsetHeight) actions.current.showCaseNow()
      else if (!jumpingRef.current) void actions.current.toCase()
    }

    const onScroll = () => {
      viewRef.current.lastScrollAt = Date.now()

      // Coming back up, always stop on the last project instead of rushing through them.
      const last = actions.current.stopFor(lastCase)
      if (window.scrollY > last + 1) below = true
      else if (below) {
        below = false
        if (phaseRef.current === 'case' && !jumpingRef.current && !glidingRef.current) {
          lastStepAt = Date.now()
          // The rest of this gesture is spent, or its momentum would skip the last project.
          wheel.used = true
          window.scrollTo({ top: last, behavior: 'instant' })
        }
      }

      actions.current.follow()
      reconcile()
      window.clearTimeout(settle)
      settle = window.setTimeout(() => {
        jumpingRef.current = false
        reconcile()
        if (phaseRef.current !== 'case' || busyRef.current || glidingRef.current) return
        // Dragging the scrollbar can stop between two projects.
        const stop = actions.current.stopFor(1)
        if (stop > 0 && window.scrollY < actions.current.stopFor(lastCase) - 1) {
          actions.current.glideTo(Math.round(window.scrollY / stop))
        }
      }, 250)
    }

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.deltaY === 0) return
      const down = event.deltaY > 0
      readWheel(event)
      if (!wants(down)) {
        // Momentum left over from the last step must not carry the page away from the project.
        const tail = wheel.used && Date.now() - lastStepAt < 2500
        if (tail && Math.abs(window.scrollY - actions.current.stopFor(lastCase)) <= 1) {
          event.preventDefault()
        }
        return
      }
      event.preventDefault()
      if (busyRef.current || glidingRef.current) {
        wheel.used = true
        return
      }
      if (wheel.used || wheel.travel < WHEEL_TRAVEL) return
      if (!down && Date.now() - viewRef.current.lastScrollAt < TOP_SETTLE_MS) return
      wheel.used = true
      move(down)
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
      const down = ['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(event.key)
      const up = ['ArrowUp', 'ArrowLeft', 'PageUp'].includes(event.key)
      if (!down && !up) return

      const track = trackRef.current
      const pinned = track !== null && window.scrollY < track.offsetHeight - window.innerHeight
      if (!pinned) return
      event.preventDefault()
      if (phaseRef.current !== 'hero' || down) move(down)
    }

    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0]
      // A finger on the badge drags the badge, not the page.
      const onBadge = event.target instanceof Element && event.target.closest('.hd-hit') !== null
      touchStart =
        touch && event.touches.length === 1 && !onBadge
          ? { x: touch.clientX, y: touch.clientY, done: false }
          : null
    }

    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (!touchStart || !touch || !event.cancelable) return
      const dy = touch.clientY - touchStart.y
      if (dy === 0) {
        // At the opening picture there is nothing to scroll natively, so keep the gesture.
        if (phaseRef.current === 'hero' && atTop()) event.preventDefault()
        return
      }
      if (touchStart.done) {
        event.preventDefault()
        return
      }
      if (!wants(dy < 0)) return
      event.preventDefault()
      // Move as soon as the direction is clear, once per swipe.
      if (Math.abs(dy) < SWIPE_PX || Math.abs(dy) < Math.abs(touch.clientX - touchStart.x)) return
      touchStart.done = true
      move(dy < 0)
    }

    const onTouchEnd = () => {
      touchStart = null
    }

    /** The name in the section bar leads back to the opening picture. */
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('a[href="#home"]')) return
      if (phaseRef.current !== 'case') return
      event.preventDefault()
      void actions.current.toHero()
    }

    const view = viewRef.current
    reconcile()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    document.addEventListener('click', onClick)
    return () => {
      window.clearTimeout(settle)
      cancelAnimationFrame(view.frame)
      view.frame = 0
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      document.removeEventListener('click', onClick)
    }
  }, [lastCase])
  /* ---------------------------------------------------------------- render */

  const inCase = phase === 'diving' || phase === 'case'
  const current = cases[index]
  const preClass = pre ? 'pre' : ''
  const setTag = (slot: number) => (el: HTMLElement | null) => {
    tagRefs.current[slot] = el
  }

  return (
    <MotionPauseScope when={offscreen}>
      <section
        id="home"
        ref={trackRef}
        className="hd-track"
        style={{ '--track': 1 + lastCase * STEP + TAIL } as CSSProperties}
      >
        <div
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
              <img ref={roomRef} className="hd-room" src={PRESENT.room} alt="" decoding="async" />
              <img ref={skyRef} className="hd-sky" src={PRESENT.sky} alt="" decoding="async" />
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
              <div className="hd-actors" aria-hidden="true">
                <img ref={personRef} src={PRESENT.person} alt="" decoding="async" />
                <img ref={deckRef} src={PRESENT.deck} alt="" decoding="async" />
                <img ref={lidRef} src={PRESENT.lid} alt="" decoding="async" />
                <img ref={fingersRef} src={PRESENT.fingers} alt="" decoding="async" />
              </div>
              <Badge ref={badgeRef} />
              <div ref={scriptRef} className={`hd-script ${preClass}`} aria-hidden="true">
                <svg viewBox="-8 0 386 190" fill="none">
                  <path id="hd-script-arc" d="M4 134Q181 42 358 134" />
                  <text textAnchor="middle">
                    <textPath href="#hd-script-arc" startOffset="50%">
                      {IDENTITY.role}
                    </textPath>
                  </text>
                  <path
                    className="hd-script-stroke"
                    d="M30 160Q181 84 338 150Q190 96 84 158Q184 112 272 146"
                  />
                </svg>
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
                    <div ref={stripRef} className="hd-strip">
                      {cases.map((study) => (
                        <img
                          key={study.id}
                          src={study.image}
                          alt={`${study.title} homepage`}
                          decoding="async"
                        />
                      ))}
                    </div>
                  </div>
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
              {current.url ? (
                <p className="hd-link">
                  project link:{' '}
                  <a href={current.url} target="_blank" rel="noopener noreferrer">
                    {new URL(current.url).host}
                  </a>
                </p>
              ) : null}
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

            <div className="hd-progress" aria-hidden="true">
              {cases.map((study, i) => (
                <i key={study.id} className={i === index ? 'on' : undefined} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </MotionPauseScope>
  )
}
