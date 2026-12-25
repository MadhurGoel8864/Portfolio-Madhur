/**
 * The second section as a timeline. Traffic builds from one request to ten thousand, jams,
 * loses the road ahead, then gets more lanes and flows. `p` is how far through the visitor is.
 */

const clamp = (v: number) => Math.min(1, Math.max(0, v))
export const part = (p: number, from: number, to: number) => clamp((p - from) / (to - from))
export const smooth = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Distance along the road at which each set of painted words sits. */
export const WORDS_AT = [118, 205, 292, 392]
/** How far the visitor has driven when the section starts and ends. */
export const LOAD_FROM = 56
export const LOAD_TO = 400

export type Load = {
  drive: number
  /** Which phrase of the sentence is being acted out, 0 to 3. */
  beat: number
  requests: number
  /** Share of the traffic on the road. */
  count: number
  speed: number
  /** 1 when nothing moves. */
  jam: number
  /** 1 when the road ahead is cut. */
  cut: number
  /** 0 is one crowded road, 1 is a wide one. */
  lanes: number
}

/** Drive quickly between words and slowly past them. */
const STOPS = [
  [0, LOAD_FROM], [0.06, WORDS_AT[0] - 27], [0.25, WORDS_AT[0] - 13],
  [0.33, WORDS_AT[1] - 25], [0.47, WORDS_AT[1] - 14],
  [0.54, WORDS_AT[2] - 25], [0.68, WORDS_AT[2] - 14],
  [0.77, WORDS_AT[3] - 27], [0.94, WORDS_AT[3] - 13], [1, LOAD_TO],
]

export const SIGN_EVERY = 62
/** How far to drive through a run of signs: quick up to each one, slow while it can be read, then under it. */
export function signsAt(p: number, signs: number) {
  const k = Math.min(signs - 1, Math.floor(p * signs))
  const u = p * signs - k
  const left = u < 0.3 ? lerp(SIGN_EVERY, 27, u / 0.3) : u < 0.8 ? lerp(27, 17, (u - 0.3) / 0.5) : lerp(17, 0, (u - 0.8) / 0.2)
  return SIGN_EVERY * (k + 1) - left
}

/** The city: one block per kind of work, and how far to drive before the first one can be read. */
export const BLOCK = 44
export const APPROACH = 71
/** How far to drive through the city: quick between blocks, a slow roll while its signs are read. */
export function cityAt(p: number, blocks: number) {
  const block = Math.min(blocks - 1, Math.floor(p * blocks))
  const u = p * blocks - block
  const from = block ? APPROACH + (block - 1) * BLOCK + 6 : 0
  const to = APPROACH + block * BLOCK
  return { block, drive: u < 0.45 ? lerp(from, to, smooth(u / 0.45)) : lerp(to, to + 6, (u - 0.45) / 0.55) }
}

export function loadAt(p: number): Load {
  let drive = LOAD_TO
  for (let i = 1; i < STOPS.length; i++) {
    const [to, end] = STOPS[i]
    if (p > to) continue
    const [from, start] = STOPS[i - 1]
    drive = lerp(start, end, clamp((p - from) / (to - from)))
    break
  }
  const rise = part(p, 0.02, 0.24)
  const jam = smooth(part(p, 0.27, 0.35)) * (1 - smooth(part(p, 0.7, 0.78)))
  const free = smooth(part(p, 0.7, 0.82))
  return {
    drive,
    beat: p < 0.28 ? 0 : p < 0.5 ? 1 : p < 0.71 ? 2 : 3,
    requests: Math.round(10 ** (rise * 4)),
    count: lerp(0.004, 1, rise ** 2.2),
    speed: lerp(1, 0.015, jam) * lerp(1, 1.5, free),
    jam,
    cut: smooth(part(p, 0.48, 0.54)) * (1 - smooth(part(p, 0.7, 0.76))),
    lanes: free,
  }
}
