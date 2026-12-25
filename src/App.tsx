import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Rating } from './Rating'
import { Solved } from './Solved'
import { beats, careerVault, experience, links, projects, pubg, signs, skills } from './content'
import type { Stage } from './stage'

/** The landmarks of the city on the first screen, in the order map.ts places them. */
const places = [
  { to: '#experience', name: 'Experience', note: `${experience.filter((j) => !/B\.?Tech/.test(j.role)).length} roles` },
  { to: '#projects', name: 'Projects', note: `${projects.length + 2} built` },
  { to: '#skills', name: 'What I work with', note: `${skills.length} areas` },
  { to: '#contact', name: 'Contact', note: 'Say hello' },
]

const external = { target: '_blank', rel: 'noreferrer' }

export function App() {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const map = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Stage | null>(null)

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let cancelled = false
    let stopMotion = () => {}
    // Loaded after the page is readable, so the text never waits for them.
    import('./stage').then(({ startStage }) => {
      if (!cancelled) stage.current = startStage(canvas.current!, map.current!, still)
    })
    if (!still) {
      import('./motion').then(({ startMotion }) => {
        if (!cancelled) stopMotion = startMotion(root.current!)
      })
    }
    return () => {
      cancelled = true
      stopMotion()
      stage.current?.stop()
      stage.current = null
    }
  }, [])

  return (
    <div ref={root}>
      <a className="skip" href="#experience">Skip to content</a>
      <canvas className="field" ref={canvas} aria-hidden="true" />
      <canvas className="field map" ref={map} aria-hidden="true" />
      <Nav />
      <header className="hero" id="top" data-step="hero">
        <div className="hero-side">
          <h1>Madhur Goel</h1>
          <p>I’m a backend engineer. I build APIs, auth and real-time systems that hold up in heavy traffic.</p>
          <p className="quiet">At Unthinkable Solutions, in Gurgaon, India. Open to backend roles.</p>
          <div className="actions">
            <a className="btn solid" href={links.resume} {...external}>Read my résumé</a>
            <a className="btn" href="#projects">See my work</a>
          </div>
        </div>
        <ul className="places">
          {places.map((p, i) => {
            const visit = () => stage.current?.visit(i)
            const leave = () => stage.current?.visit(-1)
            return (
              <li key={p.to}>
                <a href={p.to} onPointerEnter={visit} onPointerLeave={leave} onFocus={visit} onBlur={leave}><b>{p.name}</b> <span>{p.note}</span></a>
              </li>
            )
          })}
        </ul>
      </header>
      <main>
        <section className="about" data-step="about">
          <div className="hold">
            <p className="say">{beats.map((b) => <span key={b.say}>{b.say} </span>)}</p>
            <p className="count" aria-hidden="true"><b>1</b> <span>request</span></p>
          </div>
        </section>
        <Experience />
        <Projects />
        <Skills />
        <Rating />
        <Solved />
        <Signs />
      </main>
      <Contact />
    </div>
  )
}

function Nav() {
  return (
    <nav className="nav" aria-label="Main">
      <a href="#top" className="mark" aria-label="Back to the top">MG</a>
      <div className="menu">
      <a href="#experience" className="wide">Experience</a>
      <a href="#projects">Projects</a>
      <a href="#skills" className="wide">Skills</a>
      <a href="#contact">Contact</a>
      <a href={links.resume} {...external} className="pill">Résumé</a>
      </div>
    </nav>
  )
}

function Experience() {
  return (
    <section className="experience" id="experience" tabIndex={-1} data-step="experience">
      <div className="pinned">
        <h2 className="sweep">Experience</h2>
        <div className="years" aria-hidden="true">{experience.map((j, i) => <span key={i}>{j.year}</span>)}</div>
      </div>
      <ol className="jobs">
        {experience.map((j) => (
          <li className="job" key={j.where}>
            <p className="quiet">{j.when}</p>
            <h3>{j.role}</h3>
            <p className="where">{j.href ? <a href={j.href} {...external}>{j.where}</a> : j.where}</p>
            <ul>{j.points.map((p) => <li key={p}>{p}</li>)}</ul>
            {j.metric && (
              <p className="metric">
                <b><span data-count={j.metric.value} data-decimals={j.metric.decimals}>{j.metric.value}</span>{j.metric.unit}</b> {j.metric.label}
              </p>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Tilts the stack of screens towards the pointer. */
function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType === 'touch') return
  const b = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--tx', String(((e.clientX - b.left) / b.width - 0.5) * 2))
  e.currentTarget.style.setProperty('--ty', String(((e.clientY - b.top) / b.height - 0.5) * 2))
}

function Projects() {
  const [role, setRole] = useState(0)
  return (
    <section className="projects" id="projects" tabIndex={-1} data-step="projects">
      <h2 className="sr-only">Projects</h2>
      <div className="track">
        {projects.map((p) => (
          <article className="panel" key={p.name} onPointerMove={tilt}>
            <div className="copy">
              <h3>{p.name}</h3>
              <p className="what">{p.what}</p>
              <p>{p.text}</p>
              <ul className="stack">{p.stack.map((s) => <li key={s}>{s}</li>)}</ul>
              <div className="actions">
                {p.links.map((l, i) => <a key={l.href} className={i === 0 ? 'btn solid' : 'text'} href={l.href} {...external}>{l.label}</a>)}
              </div>
            </div>
            <div className={`screens of-${p.screens.length}`}>
              <div className="tilt">
                {p.screens.map((s) => <div className="screen" key={s.src}><img {...s} loading="lazy" /></div>)}
              </div>
            </div>
          </article>
        ))}
        <article className="panel half vault">
          <h3>{careerVault.name}</h3>
          <p>{careerVault.text}</p>
          <div className="roles" data-role={role}>
            <div className="tabs" role="group" aria-label="See the portal as">
              {careerVault.roles.map((r, i) => <button key={r.who} aria-pressed={role === i} onClick={() => setRole(i)}>{r.who}</button>)}
            </div>
            <ul key={role}>{careerVault.roles[role].can.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
          <div className="actions"><a className="text" href={careerVault.href} {...external}>Code</a></div>
        </article>
        <article className="panel half pubg">
          <h3>{pubg.name}</h3>
          <p>{pubg.text}</p>
          <div className="gauge">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" />
              <circle className="value" cx="60" cy="60" r="52" pathLength={100} strokeDasharray="100" strokeDashoffset={7} />
            </svg>
            <p><b data-count={pubg.score} data-decimals="2">{pubg.score}</b> R² on test data</p>
          </div>
          <div className="actions"><a className="text" href={pubg.href} {...external}>Code</a></div>
        </article>
      </div>
    </section>
  )
}

/** The signs in the city carry the names; this keeps the same list as text, and a way to each block. */
function Skills() {
  const go = (i: number) => {
    const section = document.getElementById('skills')!
    const far = section.offsetHeight - innerHeight
    // Stop where the block's signs have just lit up
    scrollTo({ top: section.getBoundingClientRect().top + scrollY + (far * (i + 0.62)) / skills.length, behavior: 'smooth' })
  }
  return (
    <section className="skills long" id="skills" tabIndex={-1} data-step="skills">
      <div className="hold">
        <h2>What I work with</h2>
        <ul className="areas">
          {skills.map((s, i) => (
            <li key={s.area}>
              <button onClick={() => go(i)}>{s.area}</button>
              <p>{s.items.join(', ')}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Signs() {
  return (
    <section className="signs long" data-step="signs">
      <div className="hold">
        <h2 className="sr-only">Along the way</h2>
        <ul>{signs.map((s) => <li className="sign" key={s.big}><b>{s.big}</b> <span>{s.text}</span></li>)}</ul>
      </div>
    </section>
  )
}

function Contact() {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')
  useEffect(() => {
    if (copied === 'no') return
    const t = setTimeout(() => setCopied('no'), 2500)
    return () => clearTimeout(t)
  }, [copied])
  const copy = () => navigator.clipboard.writeText(links.email).then(() => setCopied('yes'), () => setCopied('failed'))

  return (
    <footer className="contact" id="contact" tabIndex={-1} data-step="contact">
      <h2 className="built">Let’s talk</h2>
      <p>If you’re hiring a backend engineer, I’d like to hear about it. Email is the quickest way to reach me.</p>
      <div className="actions">
        <a className="btn solid" href={`mailto:${links.email}`}>{links.email}</a>
        <button className="btn" onClick={copy} aria-live="polite">{copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Couldn’t copy' : 'Copy email'}</button>
      </div>
      <ul className="elsewhere">
        <li><a href={links.resume} {...external}>Résumé</a></li>
        <li><a href={links.linkedin} {...external}>LinkedIn</a></li>
        <li><a href={links.github} {...external}>GitHub</a></li>
        <li><a href={links.leetcode} {...external}>LeetCode</a></li>
      </ul>
    </footer>
  )
}
