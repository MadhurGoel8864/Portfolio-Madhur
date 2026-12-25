import { useRef, type CSSProperties } from 'react'
import { solved } from './content'
import { useScene } from './useScene'

const TOTAL = solved.reduce((n, s) => n + s.count, 0)
const DIGITS = String(TOTAL).split('').map(Number)
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Where a wheel of the odometer stands. It only turns while every wheel to its right rolls over. */
function wheel(value: number, place: number) {
  const unit = 10 ** place
  const whole = Math.floor(value / unit)
  return (whole % 10) + clamp((value % unit) - (unit - 1))
}

/** Problems solved, as distance covered: an odometer, and one trail split by difficulty. */
export function Solved() {
  const ref = useRef<HTMLElement>(null)

  useScene(ref, (section) => {
    const wheels = [...section.querySelectorAll<HTMLElement>('.odometer span')]
    const legs = [...section.querySelectorAll<HTMLElement>('.legs li')]
    let shown = -1
    return {
      draw(progress, dt, still) {
        const t = still ? 1 : clamp(progress / 0.62)
        // Settles slowly on the last few
        const goal = Math.round(TOTAL * (1 - (1 - t) ** 2))
        if (goal === shown) return
        // Rolls to a whole number, so the wheels never rest between two digits
        const value = still || shown < 0 || Math.abs(goal - shown) < 0.02 ? goal : shown + (goal - shown) * Math.min(1, dt * 9)
        shown = value
        wheels.forEach((w, i) => w.style.setProperty('--at', String(wheel(value, wheels.length - 1 - i))))
        let before = 0
        legs.forEach((leg, i) => {
          leg.style.setProperty('--run', String(clamp((value - before) / solved[i].count)))
          leg.classList.toggle('on', value > before)
          before += solved[i].count
        })
      },
    }
  })

  return (
    <section className="solved long" data-step="solved" ref={ref}>
      <div className="hold">
        <h2><span className="sr-only">{TOTAL} </span>Data structures and algorithms problems solved</h2>
        <p className="odometer" aria-hidden="true">
          {DIGITS.map((d, i) => (
            <span key={i} style={{ '--at': d } as CSSProperties}><i>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, k) => <b key={k}>{n}</b>)}</i></span>
          ))}
        </p>
        <ul className="legs">
          {solved.map((s) => <li className="on" key={s.kind} style={{ '--n': s.count } as CSSProperties}><b>{s.count}</b> <span>{s.kind}</span></li>)}
        </ul>
      </div>
    </section>
  )
}
