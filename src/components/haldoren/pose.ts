/** Camera maths for the 1440 by 810 scene frame. Pure functions, no DOM access. */

export const FRAME_W = 1440
export const FRAME_H = 810
export const MOBILE_MAX = 820

/** Frame rows that must stay visible in case mode: the whole laptop. */
const LAPTOP_TOP = 79
const LAPTOP_BOTTOM = 762

/** Phone hero framing for the current photo: spans the phone hand to the laptop edge. */
const MOBILE_HERO_SPAN = 780
const MOBILE_HERO_CENTER = 755

/** Right end and width of the signature beside the phone hand, in frame units. */
const SIGNATURE_END = 412
const SIGNATURE_WIDTH = 362

export type Mode = 'hero' | 'case'

export type Pose = { x: number; y: number; s: number }

/** `mobile` follows the CSS media query, which counts the scrollbar while `width` does not. */
export type Viewport = { width: number; height: number; mobile: boolean }

export type MobileMetrics = { ticketHeight: number; descHeight: number }

export function isMobile(view: Viewport): boolean {
  return view.mobile
}

/** Viewport unit in pixels. Desktop scales with the smaller axis, phones with 430px width. */
export function viewportUnit(view: Viewport): number {
  return isMobile(view) ? view.width / 430 : Math.min(view.width / FRAME_W, view.height / 900)
}

export function computePose(mode: Mode, view: Viewport, metrics: MobileMetrics): Pose {
  const { width: W, height: H } = view

  if (!isMobile(view)) {
    const cover = Math.max(W / FRAME_W, H / FRAME_H)
    const u = Math.min(W / FRAME_W, H / 900)

    if (mode === 'hero') {
      return { s: cover, x: (W - FRAME_W * cover) / 2, y: 0 }
    }

    const top = 66 * u
    const fit = (H - top - 28 * u) / (LAPTOP_BOTTOM - LAPTOP_TOP)
    if (fit >= cover) {
      const y = Math.min(0, Math.max(H - FRAME_H * cover, top - LAPTOP_TOP * cover))
      return { s: cover, x: (W - FRAME_W * cover) / 2, y }
    }
    return { s: fit, x: (W - FRAME_W * fit) / 2, y: top - LAPTOP_TOP * fit }
  }

  if (mode === 'hero') {
    const s = Math.min(W / MOBILE_HERO_SPAN, (0.62 * H) / FRAME_H)
    return { s, x: W / 2 - MOBILE_HERO_CENTER * s, y: H - 790 * s }
  }

  /** Room for the progress marks under the laptop. */
  const foot = 0.02 * H + 26
  const uiBottom = 62 + metrics.ticketHeight + 18 + Math.max(60, metrics.descHeight) + 14
  const room = H - foot - uiBottom
  const s = Math.min((W - 28) / 905, Math.max(0.2, room / (LAPTOP_BOTTOM - 95)))
  const slack = Math.max(0, room - (LAPTOP_BOTTOM - LAPTOP_TOP) * s)
  return { s, x: W / 2 - 720 * s, y: H - foot - slack * 0.45 - LAPTOP_BOTTOM * s }
}

export type HeroFit = {
  wmLeft: number
  wmWidth: number
  badgeLeft: number
  badgeTop: number
  scriptLeft: number
  scriptScale: number
}

/** Keeps the wordmark, badge and handwriting inside the visible part of the frame (desktop hero). */
export function fitHero(pose: Pose, view: Viewport): HeroFit {
  const { x, y, s } = pose
  const vl = Math.max(0, -x / s)
  const vr = Math.min(FRAME_W, (view.width - x) / s)
  const pad = 18 / s
  const visibleBottom = Math.min(FRAME_H, (view.height - y) / s)

  return {
    wmLeft: vl + 0.6 * pad,
    wmWidth: vr - vl - 1.2 * pad,
    badgeLeft: Math.min(986, vr - pad - 417),
    badgeTop: Math.min(-165, visibleBottom - 56 / s - 935),
    // The signature ends just before the hand that holds the phone, and shrinks to fit.
    scriptLeft: Math.max(vl + pad, SIGNATURE_END - SIGNATURE_WIDTH),
    scriptScale: Math.min(1, (SIGNATURE_END - vl - pad) / SIGNATURE_WIDTH),
  }
}
