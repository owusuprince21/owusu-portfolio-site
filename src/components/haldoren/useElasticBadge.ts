import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { FRAME_W } from './pose'

/** Rest geometry in badge pixels. Must match .hd-strap and .hd-body in haldoren.css. */
const PIVOT_X = 288
const STRAP_LENGTH = 290

/** How far the strap can give, in badge pixels. Resistance grows towards the limit. */
const MAX_STRETCH = 380
const MAX_SLACK = 110
const MAX_ANGLE = 1.25

type Spring = { value: number; velocity: number }

/** Low damping lets a released value overshoot and bounce like elastic. */
const RELEASED = {
  stretch: { stiffness: 210, damping: 7.5 },
  angle: { stiffness: 46, damping: 2.6 },
}
/** Stiff and nearly critically damped, so the card stays under the pointer. */
const HELD = { stiffness: 900, damping: 52 }
/** The card swings on the clip and trails behind the strap. */
const CLIP = { stiffness: 120, damping: 7, drag: 0.55 }

const STEP = 1 / 240

function advance(spring: Spring, target: number, stiffness: number, damping: number) {
  spring.velocity += (stiffness * (target - spring.value) - damping * spring.velocity) * STEP
  spring.value += spring.velocity * STEP
}

/** Rubber band curve: follows closely at first, then approaches the limit without reaching it. */
function resist(distance: number, limit: number): number {
  return limit * (1 - Math.exp(-distance / limit))
}

/**
 * Lets a mouse or pen hold the badge, swing it and pull the strap. On release it springs back.
 * With `calm` set the badge still follows the pointer but returns without bouncing.
 */
export function useElasticBadge(enabled: boolean, calm: boolean) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const rigRef = useRef<HTMLDivElement>(null)
  const strapRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const calmRef = useRef(calm)
  const frameId = useRef(0)
  const state = useRef({
    stretch: { value: 0, velocity: 0 } as Spring,
    angle: { value: 0, velocity: 0 } as Spring,
    clip: { value: 0, velocity: 0 } as Spring,
    held: null as null | {
      pointerId: number
      restLength: number
      restAngle: number
      stretch: number
      angle: number
    },
  })

  useEffect(() => {
    calmRef.current = calm
  }, [calm])

  const draw = useCallback(() => {
    const { stretch, angle, clip } = state.current
    if (rigRef.current) rigRef.current.style.transform = `rotate(${angle.value}rad)`
    if (strapRef.current) {
      strapRef.current.style.transform = `scaleY(${Math.max(0.1, 1 + stretch.value / STRAP_LENGTH)})`
    }
    if (bodyRef.current) {
      bodyRef.current.style.transform = `translateY(${stretch.value}px) rotate(${clip.value}rad)`
    }
  }, [])

  const run = useCallback(() => {
    if (frameId.current) return
    let last = performance.now()
    let owed = 0

    const tick = (now: number) => {
      const { stretch, angle, clip, held } = state.current
      owed += Math.min(0.05, (now - last) / 1000)
      last = now

      while (owed >= STEP) {
        owed -= STEP
        const before = angle.velocity
        if (held) {
          advance(stretch, held.stretch, HELD.stiffness, HELD.damping)
          advance(angle, held.angle, HELD.stiffness, HELD.damping)
        } else if (calmRef.current) {
          advance(stretch, 0, 160, 26)
          advance(angle, 0, 160, 26)
        } else {
          advance(stretch, 0, RELEASED.stretch.stiffness, RELEASED.stretch.damping)
          advance(angle, 0, RELEASED.angle.stiffness, RELEASED.angle.damping)
        }
        if (calmRef.current) {
          clip.value = 0
          clip.velocity = 0
        } else {
          clip.velocity -= (angle.velocity - before) * CLIP.drag
          advance(clip, 0, CLIP.stiffness, CLIP.damping)
          clip.value = Math.max(-0.6, Math.min(0.6, clip.value))
        }
      }
      draw()

      const resting =
        !held &&
        Math.abs(stretch.value) < 0.15 &&
        Math.abs(stretch.velocity) < 1 &&
        [angle, clip].every((s) => Math.abs(s.value) < 0.0006 && Math.abs(s.velocity) < 0.004)
      if (resting) {
        for (const spring of [stretch, angle, clip]) {
          spring.value = 0
          spring.velocity = 0
        }
        draw()
        frameId.current = 0
        return
      }
      frameId.current = requestAnimationFrame(tick)
    }
    frameId.current = requestAnimationFrame(tick)
  }, [draw])

  useEffect(
    () => () => {
      cancelAnimationFrame(frameId.current)
      frameId.current = 0
    },
    []
  )

  /** Pointer position relative to the top of the strap, as a length and a hanging angle. */
  const locate = useCallback((clientX: number, clientY: number) => {
    const root = rootRef.current
    const frame = root?.offsetParent
    if (!root || !frame) return null
    const box = frame.getBoundingClientRect()
    const scale = box.width / FRAME_W
    const x = (clientX - box.left) / scale - root.offsetLeft - PIVOT_X
    const y = (clientY - box.top) / scale - root.offsetTop
    return { length: Math.hypot(x, y), angle: Math.atan2(-x, y) }
  }, [])

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enabled || event.pointerType === 'touch' || event.button !== 0) return
    const at = locate(event.clientX, event.clientY)
    if (!at) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const { stretch, angle } = state.current
    state.current.held = {
      pointerId: event.pointerId,
      restLength: at.length - stretch.value,
      restAngle: at.angle - angle.value,
      stretch: stretch.value,
      angle: angle.value,
    }
    rootRef.current?.classList.add('is-held')
    run()
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const { held } = state.current
    if (!held || held.pointerId !== event.pointerId) return
    const at = locate(event.clientX, event.clientY)
    if (!at) return
    const pull = at.length - held.restLength
    held.stretch = pull >= 0 ? resist(pull, MAX_STRETCH) : -resist(-pull, MAX_SLACK)
    const turn = Math.atan2(Math.sin(at.angle - held.restAngle), Math.cos(at.angle - held.restAngle))
    held.angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, turn))
  }

  const release = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (state.current.held?.pointerId !== event.pointerId) return
    state.current.held = null
    rootRef.current?.classList.remove('is-held')
  }

  /** A light nudge on hover hints that the badge can be grabbed. */
  const onPointerEnter = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!enabled || calmRef.current || event.pointerType === 'touch' || frameId.current) return
    state.current.angle.velocity += event.movementX < 0 ? 0.55 : -0.55
    run()
  }

  return {
    rootRef,
    rigRef,
    strapRef,
    bodyRef,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
      onPointerEnter,
    },
  }
}
