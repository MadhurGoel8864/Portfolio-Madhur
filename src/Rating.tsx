import { useRef } from 'react'
import { contests, links } from './content'
import { useScene } from './useScene'

const W = 1000
const H = 460
const LOW = 1470
const HIGH = 1900
const points = contests.map((c, i) => ({ x: (i / (contests.length - 1)) * W, y: H - ((c.rating - LOW) / (HIGH - LOW)) * H }))
/** A smooth line through every contest. It never overshoots, so each point reads true. */
const path = points.reduce((d, p, i) => {
  if (!i) return `M${p.x},${p.y}`
  const before = points[i - 1]
  const mid = (before.x + p.x) / 2
  return `${d} C${mid},${before.y} ${mid},${p.y} ${p.x.toFixed(1)},${p.y.toFixed(1)}`
}, '')
const peak = contests[contests.length - 1]

const FRAMES = 51
const ACROSS = 8
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** The contest rating as one more light trail, climbing to the Knight badge. */
export function Rating() {
  const ref = useRef<HTMLElement>(null)

  useScene(ref, (section) => {
    const line = section.querySelector<SVGPathElement>('.climb .mask')!
    const head = section.querySelector<HTMLElement>('.head')!
    const label = section.querySelector<HTMLElement>('.head span')!
    const number = section.querySelector<HTMLElement>('.now b')!
    const chart = section.querySelector<HTMLElement>('.chart')!
    const dots = [...section.querySelectorAll<SVGCircleElement>('.climb circle')]
    const badge = section.querySelector<HTMLCanvasElement>('.badge canvas')!
    const ctx = badge.getContext('2d')!
    const sheet = new Image()
    sheet.src = '/knight.webp'
    const total = line.getTotalLength()
    // Distance along the line at each contest
    const marks = points.map((p) => {
      let a = 0, b = total
      for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (line.getPointAtLength(m).x < p.x) a = m; else b = m }
      return a
    })
    let shown = -1
    let turn = 0
    /** The turn it is settling towards; always one that faces the front. */
    let home = 0
    let flick = 0
    let won = false
    let drag: number | null = null
    let hover = -1

    const down = (e: PointerEvent) => { drag = e.clientX; flick = 0; badge.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => {
      if (drag === null) return
      flick = (e.clientX - drag) * 5
      turn += (e.clientX - drag) * 0.12
      drag = e.clientX
    }
    const up = () => {
      if (drag === null) return
      drag = null
      home = Math.round((turn + flick) / FRAMES) * FRAMES
    }
    const over = (e: PointerEvent) => {
      const box = chart.getBoundingClientRect()
      hover = Math.round(clamp((e.clientX - box.left) / box.width) * (contests.length - 1))
    }
    const out = () => { hover = -1 }
    badge.addEventListener('pointerdown', down)
    badge.addEventListener('pointermove', move)
    badge.addEventListener('pointerup', up)
    badge.addEventListener('pointercancel', up)
    chart.addEventListener('pointermove', over)
    chart.addEventListener('pointerleave', out)

    return {
      draw(progress, dt, still) {
        const p = clamp(progress / 0.72)
        const along = total * p
        line.style.strokeDashoffset = String(total - along)
        line.style.strokeDasharray = String(total)
        const reached = marks.filter((m) => m <= along + 0.5).length - 1
        dots.forEach((d, i) => d.classList.toggle('on', i <= reached))

        // The label follows the light, or the pointer once the line is drawn
        const pick = hover >= 0 && hover <= reached ? hover : reached
        const at = hover >= 0 && hover <= reached ? points[pick] : line.getPointAtLength(along)
        head.style.left = `${(at.x / W) * 100}%`
        head.style.top = `${(at.y / H) * 100}%`
        head.classList.toggle('late', at.x > W * 0.55)
        label.textContent = `${contests[pick].name}, ${contests[pick].date}`
        const rating = Math.round(pick === reached && p < 1 ? LOW + ((H - at.y) / H) * (HIGH - LOW) : contests[pick].rating)
        if (rating !== shown) number.textContent = (shown = rating).toLocaleString('en-US')

        // Arrival: the badge spins in fast and settles facing the visitor
        if (p >= 1 && !won) { won = true; home = 0; turn = still ? 0 : -2 * FRAMES; section.classList.add('won') }
        if (p < 0.92 && won) { won = false; section.classList.remove('won') }
        if (drag === null) turn += (home - turn) * Math.min(1, dt * 2.4)
        if (!sheet.complete || !sheet.naturalWidth) return
        const f = ((Math.round(turn) % FRAMES) + FRAMES) % FRAMES
        const size = sheet.naturalWidth / ACROSS
        if (badge.width !== size) badge.width = badge.height = size
        ctx.clearRect(0, 0, size, size)
        ctx.drawImage(sheet, (f % ACROSS) * size, Math.floor(f / ACROSS) * size, size, size, 0, 0, size, size)
      },
      stop() {
        chart.removeEventListener('pointermove', over)
        chart.removeEventListener('pointerleave', out)
        badge.removeEventListener('pointerdown', down)
        badge.removeEventListener('pointermove', move)
        badge.removeEventListener('pointerup', up)
        badge.removeEventListener('pointercancel', up)
      },
    }
  })

  return (
    <section className="rating long" data-step="rating" ref={ref}>
      <div className="hold">
        <div className="now">
          <h2>LeetCode contest rating</h2>
          <p><b>{peak.rating.toLocaleString('en-US')}</b></p>
          <p className="quiet">{contests.length} contests, from the first to my peak. The line is every one of them.</p>
        </div>
        <div className="chart" aria-hidden="true">
          <svg className="climb" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            <defs>
              <linearGradient id="heat" x1="0" x2="1">
                <stop offset="0" stopColor="#ff2a1f" />
                <stop offset=".55" stopColor="#ff8a2a" />
                <stop offset="1" stopColor="#fff1dc" />
              </linearGradient>
              <mask id="drawn" maskUnits="userSpaceOnUse" x="-40" y="-40" width={W + 80} height={H + 80}>
                <path className="mask" d={path} />
              </mask>
            </defs>
            {[1500, 1600, 1700, 1800].map((r) => <line key={r} x1="0" x2={W} y1={H - ((r - LOW) / (HIGH - LOW)) * H} y2={H - ((r - LOW) / (HIGH - LOW)) * H} />)}
            <g mask="url(#drawn)">
              {['wide', 'mid', 'core'].map((c) => <path key={c} className={c} d={path} />)}
            </g>
            {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3" />)}
          </svg>
          {[1500, 1600, 1700, 1800].map((r) => <i key={r} style={{ top: `${(1 - (r - LOW) / (HIGH - LOW)) * 100}%` }}>{r.toLocaleString('en-US')}</i>)}
          <div className="head"><span>{peak.name}, {peak.date}</span></div>
        </div>
        <div className="badge">
          <canvas width="300" height="300" role="img" aria-label="LeetCode Knight badge" />
          <p><a href={links.leetcode} target="_blank" rel="noreferrer">Knight badge</a></p>
          <p className="quiet">For the top quarter of contestants rated 1,600 and up. Drag it to spin it.</p>
        </div>
      </div>
    </section>
  )
}
