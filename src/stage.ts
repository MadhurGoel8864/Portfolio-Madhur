import type { Board, Building } from './city'
import { beats, signs, skills } from './content'
import { LAMP_EVERY } from './kit'
import { APPROACH, BLOCK, LOAD_FROM, LOAD_TO, SIGN_EVERY, WORDS_AT, cityAt, loadAt, signsAt } from './load'
import { createMap, type SiteMap } from './map'
import { createRoad, type Decal, type Pose, type Road } from './road'
import type { Place } from './runner'

/** Drives the road from the scroll position: where the camera is, and how the traffic behaves. */

const BASE: Pose = { x: 0, y: 3.4, pitch: -0.04, yaw: 0, roll: 0, fov: 50, bend: 0, wave: 0, hill: 0, gap: 1.2, spread: 2, count: 1, speed: 1, length: 34, glow: 1, ground: 1, posts: 1 }
const pose = (p: Partial<Pose>): Pose => ({ ...BASE, ...p })

const WIDE: Record<string, Pose> = {
  // The city covers this one until the camera has come down to the road
  hero: pose({ gap: 8.6 }),
  about: pose({ gap: 8.6 }),
  experience: pose({ x: 17, y: 34, pitch: -1.25, gap: 1.5, spread: 2.2, wave: 4, glow: 0.62, ground: 0.8 }),
  projects: pose({ x: 15, y: 3.8, yaw: 1.2, pitch: 0.2, glow: 0.48, ground: 0.5, posts: 0 }),
  skills: pose({ y: 3.2, pitch: 0.12, gap: 3.4, spread: 0.75, glow: 0.7 }),
  rating: pose({ x: 9, y: 2.4, pitch: 0.2, bend: -2.4, glow: 0.24, ground: 0.35, posts: 0 }),
  // Looking left puts the road beside the count, and looking up keeps it below
  solved: pose({ yaw: 0.36, pitch: 0.15, gap: 4, glow: 0.9 }),
  signs: pose({ y: 2.6, pitch: 0.1, gap: 2.4, speed: 1.25 }),
  contact: pose({ x: 14, y: 4.2, bend: 1.6, pitch: 0, spread: 1.7 }),
}
const NARROW: Record<string, Pose> = {
  ...WIDE,
  hero: pose({ gap: 4, spread: 1.4, fov: 64, pitch: -0.02 }),
  about: pose({ gap: 4, spread: 1.4, fov: 64, pitch: -0.02 }),
  experience: pose({ x: 3, y: 34, pitch: -1.25, wave: 4, glow: 0.2, ground: 0.4 }),
  projects: pose({ x: 15, y: 5, yaw: 1.2, pitch: 0.2, glow: 0.35, ground: 0.4 }),
  solved: pose({ x: 9, y: 2.4, pitch: 0.26, bend: -2.4, glow: 0.12, ground: 0.15, posts: 0 }),
  signs: pose({ y: 2.6, pitch: 0.1, gap: 2.4, speed: 1.25, fov: 70 }),
  contact: pose({ x: 6, y: 5, bend: 1.2, pitch: -0.05, fov: 62, spread: 1.5 }),
}

const CITY = 575
const CITY_TO = CITY + APPROACH + BLOCK * (skills.length - 1) + 6
const SIGNS_FROM = CITY_TO + 160
const SIGNS_TO = SIGNS_FROM + SIGN_EVERY * signs.length
/** The last words stand between two lamp posts. */
const END = Math.ceil((SIGNS_TO + 60) / LAMP_EVERY) * LAMP_EVERY
/** How far along the road each section begins and ends. */
const DRIVE: Record<string, [number, number]> = {
  hero: [0, 0], about: [LOAD_FROM, LOAD_TO], experience: [440, 500], projects: [520, 560], skills: [CITY, CITY_TO],
  rating: [CITY_TO + 112, CITY_TO + 130], solved: [CITY_TO + 134, CITY_TO + 140], signs: [SIGNS_FROM, SIGNS_TO], contact: [END, END],
}

/** Someone runs the whole road ahead of the visitor, and waits at the end of it. */
const RUNNER: Place = { x: 0, s: 15, tall: 1.9, turn: Math.PI, show: 1, run: 1 }
const RUNNERS: Record<string, Place> = {
  hero: { ...RUNNER, x: 6.15, s: 15 },
  about: { ...RUNNER, x: 6.15, s: 15 },
  experience: { ...RUNNER, x: 0, s: 16, tall: 2.4 },
  projects: { ...RUNNER, x: -1.5, s: 1.6 },
  skills: { ...RUNNER, x: 4.4, s: 13 },
  rating: { ...RUNNER, x: 0, s: 30, show: 0 },
  solved: { ...RUNNER, x: 0, s: 21 },
  signs: { ...RUNNER, x: 0, s: 14 },
  contact: { ...RUNNER, x: 9.2, s: 11.5, turn: 0.25, run: 0 },
}

/** White at the first block, tail-light red by the last. */
const HUES = ['#ffe9cc', '#ffc36e', '#ff9a35', '#ff7a2c', '#ff5226', '#ff3426']

/** Each area of work is a block; its skills are signs on the four nearest roofs. */
function plan() {
  const buildings: Building[] = [], boards: Board[] = []
  skills.forEach(({ items }, k) => {
    const start = CITY + APPROACH + k * BLOCK
    items.forEach((text, i) => {
      const side = i % 2 ? 1 : -1
      const far = i > 1
      const spot = { x: side * 14, at: start + (far ? 51 : 34) }
      // The far pair stands high enough to be read over the near one
      const roof = (far ? 13.2 : 4.6) + ((k + i) % 2) * (far ? 1.2 : 0.8)
      buildings.push({ x: spot.x, at: spot.at, width: 11.5, depth: 3.5, height: roof, plain: true })
      boards.push({ ...spot, at: spot.at + 0.4, text, roof, colour: HUES[k] })
    })
  })
  let seed = 23
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (const side of [-1, 1]) for (const [x, low, high] of [[27, 12, 26], [43, 22, 48], [62, 30, 70]]) {
    for (let at = CITY + 34; at < CITY_TO + 90; ) {
      const depth = 10 + random() * 10
      buildings.push({ x: side * (x + random() * 4), at, width: 11 + random() * 5, depth, height: low + (high - low) * random() ** 1.6 })
      at += depth + 2 + random() * 7
    }
  }
  return { buildings, boards }
}

/** Standing up, the letters can be wider on a tablet than on a phone. */
const upright = () => Math.min(19, (15.2 * innerWidth) / innerHeight / 0.462)

const decals = (narrow: boolean): Decal[] => [
  ...beats.map((b, i) => ({
    lines: b.road, at: WORDS_AT[i],
    width: (b.road[0] === 'FAIL' ? 9.5 : 11) * (narrow ? 0.62 : 1),
    depth: b.road.length > 1 ? 19 : 14,
  })),
  ...skills.map((k, i) => ({ lines: k.road, at: CITY + APPROACH + i * BLOCK + 19, width: k.road.length > 1 ? 6.4 : 7, depth: k.road.length > 1 ? 13 : 9 })),
  narrow
    ? { lines: ['LET’S', 'TALK'], at: END + 31, width: upright(), depth: 1.05, standing: true, x: 6, lift: 2.2 }
    : { lines: ['LET’S TALK'], at: END + 33, width: 43, depth: 1.15, standing: true, x: 11.5, lift: 1.6, turn: -0.1 },
]

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const blend = <T extends Record<string, number>>(a: T, b: T, t: number) => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k], b[k], t)])) as T

export function startStage(canvas: HTMLCanvasElement, sky: HTMLCanvasElement, still: boolean) {
  const sections = [...document.querySelectorAll<HTMLElement>('[data-step]')]
  const about = document.querySelector<HTMLElement>('.about')!
  const count = about.querySelector<HTMLElement>('.count b')!
  const noun = about.querySelector<HTMLElement>('.count span')!
  const says = [...about.querySelectorAll<HTMLElement>('.say span')]
  const city = document.querySelector<HTMLElement>('.skills')!
  const areas = [...city.querySelectorAll<HTMLElement>('.areas li')]
  const plates = [...document.querySelectorAll<HTMLElement>('.sign')]
  const narrow = innerWidth < innerHeight
  const hero = document.querySelector<HTMLElement>('.hero')!
  const places = [...hero.querySelectorAll<HTMLElement>('.places li')]
  const root = document.documentElement
  let road: Road | null = null
  let map: SiteMap | null = null
  let warm = 0
  let stopped = false
  let frame = 0
  let last = 0
  let age = 0
  let beat = -1
  let block = -1
  let hurry = 0
  let wasAt = 0

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    const passed = last ? (now - last) / 1000 : 0.016
    const dt = Math.min(0.05, passed)
    last = now
    if (!road && !map) return
    // The arrival keeps to the clock even when frames are slow
    age += Math.min(0.3, passed)
    const h = innerHeight
    const poses = innerWidth < innerHeight ? NARROW : WIDE

    // Which section is on screen, how far through it we are, and how far the next has arrived
    const boxes = sections.map((s) => (s.closest('.pin-spacer') ?? s).getBoundingClientRect())
    let i = 0
    while (i < sections.length - 1 && boxes[i + 1].top <= 0) i++
    const name = sections[i].dataset.step!
    const inside = clamp(-boxes[i].top / Math.max(1, boxes[i].height - h))
    const next = sections[i + 1]?.dataset.step
    const arrived = next ? clamp((h - boxes[i + 1].top) / h) : 0

    // The first screen looks down on the city, then comes down to its road and hands over to it
    const covered = map && name === 'hero' ? !road ? 1 : 1 - smooth(clamp((arrived - (still ? 0 : 0.4)) / 0.24)) : 0
    if (map) {
      sky.style.opacity = String(covered)
      sky.style.visibility = covered ? 'visible' : 'hidden'
      const words = name === 'hero' ? clamp(1 - arrived * 4) : 0
      hero.style.setProperty('--words', String(words))
      if (covered) map.frame(age, clamp(arrived / 0.62), still ? 0 : dt, still)
      places.forEach((p, k) => {
        p.style.visibility = words ? 'visible' : 'hidden'
        if (!words) return
        const at = map!.label(k)
        p.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`
        p.classList.toggle('up', still || age > 1.5 + k * 0.16)
      })
    }
    // Drawn a few times under the city, so it is ready when the camera lands
    if (!road || (covered === 1 && warm++ > 3)) return

    const load = loadAt(name === 'about' ? inside : i > 0 ? 1 : 0)
    const here: Pose = { ...poses[name] }
    const inLoad = name === 'about' || (name === 'hero' && arrived > 0)
    const crowd = (p: Pose): Pose => ({
      ...p,
      count: load.count, speed: load.speed,
      gap: lerp(p.gap, p.gap * 0.78, load.count) + load.lanes * 1.2,
      spread: p.spread * (1 + load.lanes * 0.5),
      // The lights go out with the road, flickering as they do
      ground: 1 - load.cut * (0.68 - 0.25 * Number(Math.sin(now * 0.021) * Math.sin(now * 0.0073) > 0.55)),
    })
    const from = name === 'about' ? crowd(here) : here
    const to = next === 'about' ? crowd(poses.about) : next ? poses[next] : here
    let drive = lerp(...DRIVE[name], inside)
    if (name === 'about') drive = load.drive
    const town = cityAt(name === 'skills' ? inside : 0, skills.length)
    if (name === 'skills') drive = CITY + town.drive
    if (name === 'signs') drive = SIGNS_FROM + signsAt(inside, signs.length)
    if (next) drive = lerp(drive, DRIVE[next][0], arrived)

    // Scrolling hurries the runner along
    hurry += (Math.min(1, Math.abs(scrollY - wasAt) / Math.max(dt, 0.008) / 2600) - hurry) * Math.min(1, dt * 6)
    wasAt = scrollY
    // Standing still, the list of skills is on the page itself, so the city stays away
    const inCity = still ? 0 : name === 'skills' ? 1 : next === 'skills' ? smooth(clamp(arrived * 1.3)) : name === 'rating' ? 1 : 0
    const change = smooth(clamp(arrived * 1.4 - 0.2))

    road.frame(
      blend(from, to, smooth(arrived)), still ? DRIVE[name][0] : drive,
      { jam: inLoad ? load.jam : 0, cut: inLoad ? load.cut : 0, exposure: still ? 1 : 1 - Math.pow(1 - clamp(age / 2.6), 3), sweep: still ? 1 : clamp((age - 0.15) / 1.7),
        city: inCity, hurry, runner: next ? blend(RUNNERS[name], RUNNERS[next], change) : RUNNERS[name] },
      still ? 0 : dt,
    )
    if (still) return

    if (inLoad) {
      count.textContent = load.requests.toLocaleString('en-US')
      if (load.beat !== beat) {
        beat = load.beat
        says.forEach((s, k) => s.classList.toggle('lit', k <= beat))
        about.dataset.beat = String(beat)
      }
      noun.textContent = load.requests === 1 ? 'request' : `requests${beats[load.beat].count}`
    }

    if (name === 'skills' || next === 'skills') {
      if (town.block !== block) {
        block = town.block
        areas.forEach((a, k) => a.classList.toggle('on', k === block))
      }
      city.style.setProperty('--seen', String(clamp(1.6 - town.drive / (APPROACH * 0.5))))
    }

    // The signs are ordinary text, held in place over the road
    const near = name === 'signs' || next === 'signs'
    plates.forEach((plate, k) => {
      const s = SIGNS_FROM + SIGN_EVERY * (k + 1) - drive
      const show = near && s > 5.5 && s < 130
      plate.style.visibility = show ? 'visible' : 'hidden'
      if (!show) return
      const spot = road!.project(s, 0, 5.9)
      const scale = (spot.metre * (innerWidth < innerHeight ? 8.6 : 15)) / plate.offsetWidth
      plate.style.transform = `translate(${spot.x}px, ${spot.y}px) scale(${scale}) translate(-50%, -100%)`
      plate.style.opacity = String(clamp((130 - s) / 60))
      plate.style.setProperty('--lit', String(clamp((75 - s) / 45)))
      plate.style.zIndex = String(200 - Math.round(s))
    })
  }

  const start = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(tick)
  }
  const skyline = createMap(sky).then(
    (m) => {
      if (stopped) return m.destroy()
      map = m
      root.classList.add('mapped')
      start()
    },
    (error) => {
      // The road alone can carry the first screen, with the places as a plain list
      root.classList.add('unmapped')
      console.warn('The city could not start:', error)
    },
  )
  const highway = createRoad(canvas, decals(narrow), plan())
  // The city comes first, so the road never shows before it
  skyline.then(() => highway).then(
    (r) => {
      if (stopped) return r.destroy()
      road = r
      start()
      canvas.classList.add('ready')
    },
    (error) => {
      // Without WebGL the headings show as ordinary text, and nothing waits for the road.
      cancelAnimationFrame(frame)
      map?.destroy()
      map = null
      sky.style.visibility = 'hidden'
      places.forEach((p) => p.removeAttribute('style'))
      root.classList.add('flat')
      root.classList.remove('moving', 'mapped')
      dispatchEvent(new Event('resize'))
      console.warn('The road could not start:', error)
    },
  )

  const onMove = (e: PointerEvent) => {
    road?.movePointer(e.clientX, e.clientY)
    map?.movePointer(e.clientX, e.clientY)
  }
  const onDown = () => road?.rush()
  if (!still) {
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('pointerdown', onDown, { passive: true })
  }
  return {
    /** Lights the way to one of the places in the city; -1 lets go. */
    visit(place: number) { map?.visit(place) },
    stop() {
      stopped = true
      cancelAnimationFrame(frame)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerdown', onDown)
      road?.destroy()
      map?.destroy()
      root.classList.remove('mapped', 'unmapped')
    },
  }
}
export type Stage = ReturnType<typeof startStage>
