/**
 * Keyframes for the move in which the person holds out the laptop, leaves it floating and slides
 * out of the picture. All coordinates are frame units of the 1440 by 810 scene.
 */

export const PRESENT_MS = 1150
/** The turning clip fades in over the photographed laptop during the last part of the move. */
export const HANDOVER = 0.8

type Matrix = [number, number, number, number, number, number]
type Point = [number, number]

/** Affine map that takes three points to three other points. */
function mapPoints(from: [Point, Point, Point], to: [Point, Point, Point]): Matrix {
  const [[x0, y0], [x1, y1], [x2, y2]] = from
  const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
  const solve = (v0: number, v1: number, v2: number) => {
    const p = ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / det
    const q = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / det
    return [p, q, v0 - p * x0 - q * y0]
  }
  const [a, c, e] = solve(to[0][0], to[1][0], to[2][0])
  const [b, d, f] = solve(to[0][1], to[1][1], to[2][1])
  return [a, b, c, d, e, f]
}

const apply = ([a, b, c, d, e, f]: Matrix, [x, y]: Point): Point => [
  a * x + c * y + e,
  b * x + d * y + f,
]

/** Corners of the laptop in the hero photo, and where the first frame of the clip has them. */
const HINGE_FRONT: Point = [789.3, 832.3]
const HINGE_BACK: Point = [805, 767.5]
const LID_END = mapPoints(
  [[866.6, 578.4], [1169.7, 541.6], HINGE_FRONT],
  [
    [981, 270],
    [1176, 270],
    [873, 627],
  ]
)
/** Shares the hinge with the lid, so the two parts never come apart. */
const DECK_END = mapPoints(
  [HINGE_FRONT, [632.1, 795.5], HINGE_BACK],
  [[873, 627], [573, 609], apply(LID_END, HINGE_BACK)]
)

const PIVOT: Point = [660, 860]

/** Rotation, scale and shift around the point where the person stands. */
function pose(angle: number, scale: number, dx: number, dy: number): Matrix {
  const r = (angle * Math.PI) / 180
  const a = Math.cos(r) * scale
  const b = Math.sin(r) * scale
  const [x, y] = PIVOT
  return [a, b, -b, a, x - a * x + b * y + dx, y - b * x - a * y + dy]
}

const clamp = (t: number) => Math.min(1, Math.max(0, t))
const ease = (t: number) => t * t * (3 - 2 * t)

/** Leans in to hold out the laptop first, then slides out to the left past the camera. */
function person(t: number): Matrix {
  const lean = ease(clamp(t / 0.34))
  const leave = clamp((t - 0.26) / 0.74) ** 2.2
  return pose(
    1.6 * lean - 5 * leave,
    1 + 0.02 * lean + 0.38 * leave,
    16 * lean - 1500 * leave,
    -8 * lean + 70 * leave
  )
}

function laptop(end: Matrix, t: number): Matrix {
  const held = person(Math.min(t, 0.26))
  const free = ease(clamp((t - 0.2) / 0.8))
  return held.map((value, i) => value + (end[i] - value) * free) as Matrix
}

const SAMPLES = 28

function sample(at: (t: number) => Keyframe): Keyframe[] {
  return Array.from({ length: SAMPLES + 1 }, (_, i) => ({
    offset: i / SAMPLES,
    ...at(i / SAMPLES),
  }))
}

const css = (m: Matrix) => `matrix(${m.map((v) => v.toFixed(5)).join(', ')})`
/** Fades out while the clip, which shows the same laptop, fades in. */
const handover = (t: number) => 1 - ease(clamp((t - HANDOVER) / (1 - HANDOVER)))

export const PRESENT_KEYFRAMES = {
  person: sample((t) => ({
    transform: css(person(t)),
    filter: `blur(${(7 * clamp((t - 0.45) / 0.55)).toFixed(2)}px)`,
  })),
  lid: sample((t) => ({ transform: css(laptop(LID_END, t)), opacity: handover(t) })),
  deck: sample((t) => ({ transform: css(laptop(DECK_END, t)), opacity: handover(t) })),
}
