/** Small helpers around the Web Animations API. */

export const EASE = 'cubic-bezier(.2,.8,.2,1)'

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

export function nextFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    const step = (left: number) => {
      if (left <= 0) {
        resolve()
        return
      }
      requestAnimationFrame(() => step(left - 1))
    }
    step(count)
  })
}

/** Runs a keyframe animation; with reduced motion every duration and delay collapses to zero. */
export function play(
  element: Element | null | undefined,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
  reduced: boolean
): Animation | null {
  if (!element) return null
  const merged: KeyframeAnimationOptions = { fill: 'both', easing: EASE, ...options }
  if (reduced) {
    merged.duration = 0
    merged.delay = 0
  }
  return element.animate(keyframes, merged)
}

/** Resolves when the animation ends or is cancelled. */
export function settled(animation: Animation | null): Promise<void> {
  if (!animation) return Promise.resolve()
  return animation.finished.then(
    () => undefined,
    () => undefined
  )
}

export function clearAnimations(element: Element | null | undefined): void {
  element?.getAnimations().forEach((animation) => animation.cancel())
}
