import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

/** Scroll-driven motion for the page. Everything is readable without it. */
export function startMotion(root: HTMLElement) {
  gsap.registerPlugin(ScrollTrigger)
  const lenis = new Lenis({ lerp: 0.11 })
  lenis.on('scroll', ScrollTrigger.update)
  const raf = (time: number) => lenis.raf(time * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)

  const onAnchor = (e: MouseEvent) => {
    const link = (e.target as Element).closest?.('a[href^="#"]')
    const target = link && document.querySelector<HTMLElement>(link.getAttribute('href')!)
    if (!target) return
    e.preventDefault()
    lenis.scrollTo(target, { duration: 1.6, onComplete: () => target.focus({ preventScroll: true }) })
    history.replaceState(null, '', link!.getAttribute('href'))
  }
  root.addEventListener('click', onAnchor)

  const all = <T extends Element = HTMLElement>(selector: string, from: Element = root) => [...from.querySelectorAll<T & HTMLElement>(selector)]
  // The menu steps aside while reading down, and returns on the way up
  const nav = root.querySelector('.nav')!
  lenis.on('scroll', ({ scroll, direction }: Lenis) => nav.classList.toggle('away', direction === 1 && scroll > 200))

  const media = gsap.matchMedia(root)

  media.add({ wide: '(min-width: 900px)', any: 'all' }, (context) => {
    const wide = context.conditions!.wide

    // The words leave as the camera comes down into the city
    gsap.fromTo('.hero-side', { opacity: 1 }, { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top-=4%', end: 'top top-=30%', scrub: true } })

    // Years roll as jobs pass
    const jobs = all('.job')
    const setJob = (i: number) => {
      gsap.to('.years span', { yPercent: -100 * i, duration: 0.9, ease: 'expo.out', overwrite: true })
      jobs.forEach((j, k) => j.classList.toggle('active', k === i))
    }
    jobs.forEach((job, i) => ScrollTrigger.create({ trigger: job, start: 'top 58%', end: 'bottom 58%', onToggle: (s) => s.isActive && setJob(i) }))
    setJob(0)
    // A light runs down the list as it is read
    gsap.fromTo('.jobs', { '--run': 0 }, { '--run': 1, ease: 'none', scrollTrigger: { trigger: '.jobs', start: 'top 58%', end: 'bottom 58%', scrub: 0.4 } })

    // Projects slide sideways while the page is pinned
    const track = root.querySelector<HTMLElement>('.track')!
    if (wide) {
      const distance = () => track.scrollWidth - innerWidth
      const slide = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: { trigger: '.projects', pin: true, scrub: true, end: () => `+=${distance()}`, invalidateOnRefresh: true },
      })
      all('.panel').forEach((panel, i) => {
        const screens = all('.screen', panel)
        const during = i === 0 ? { trigger: '.projects', start: 'top 80%', end: 'top top', scrub: true } : { trigger: panel, containerAnimation: slide, start: 'left 95%', end: 'left 5%', scrub: true }
        if (screens.length) gsap.from(screens, { x: 500, z: -500, rotationY: -55, ease: 'none', stagger: 0.12, scrollTrigger: during })
        const title = panel.querySelector('h3')
        if (title) gsap.fromTo(title, { '--sweep': 0 }, { '--sweep': 1, ease: 'none', scrollTrigger: i === 0 ? during : { trigger: panel, containerAnimation: slide, start: 'left 85%', end: 'left 20%', scrub: true } })
      })
    } else {
      all('.panel').forEach((panel) => {
        const screens = all('.screen', panel)
        const during = { trigger: panel, start: 'top 85%', end: 'top 25%', scrub: true }
        if (screens.length) gsap.from(screens, { y: 120, rotationX: -30, ease: 'none', stagger: 0.12, scrollTrigger: during })
      })
    }

    // Headlights pass over each heading as it arrives
    all('.sweep').forEach((h) =>
      gsap.fromTo(h, { '--sweep': 0 }, { '--sweep': 1, duration: 1.5, ease: 'power2.out', scrollTrigger: { trigger: h, start: 'top 82%', once: true } }),
    )

    // Numbers count up once
    all('[data-count]').forEach((el) => {
      const end = Number(el.dataset.count)
      const decimals = Number(el.dataset.decimals ?? 0)
      const n = { v: 0 }
      const show = () => (el.textContent = n.v.toFixed(decimals))
      gsap.to(n, { v: end, duration: 1.6, ease: 'expo.out', onUpdate: show, scrollTrigger: { trigger: el, start: 'top 90%', once: true } })
    })
    gsap.fromTo('.gauge .value', { strokeDashoffset: 100 }, { strokeDashoffset: 7, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: '.gauge', start: wide ? 'top 120%' : 'top 85%', once: true } })
  })

  document.fonts.ready.then(() => ScrollTrigger.refresh())

  return () => {
    root.removeEventListener('click', onAnchor)
    media.revert()
    gsap.ticker.remove(raf)
    lenis.destroy()
  }
}
