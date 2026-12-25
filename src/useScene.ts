import { useEffect, type RefObject } from 'react'

export type Scene = {
  /** `progress` runs from 0 when the section reaches the top of the window to 1 when it leaves. */
  draw(progress: number, dt: number, still: boolean): void
  resize?(): void
  stop?(): void
}

/** Runs a section's drawing loop, only while that section is on screen. */
export function useScene(section: RefObject<HTMLElement | null>, create: (section: HTMLElement) => Scene) {
  useEffect(() => {
    const el = section.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const scene = create(el)
    let frame = 0
    let last = 0
    const step = (now: number) => {
      const box = el.getBoundingClientRect()
      const room = box.height - innerHeight
      const progress = still || room < 40 ? (box.top < innerHeight * 0.6 || still ? 1 : 0) : Math.min(1, Math.max(0, -box.top / room))
      scene.draw(progress, Math.min(0.05, (now - last) / 1000 || 0.016), still)
      last = now
      if (!still) frame = requestAnimationFrame(step)
    }
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry.isIntersecting) frame = requestAnimationFrame(step)
    })
    const sized = new ResizeObserver(() => {
      scene.resize?.()
      if (still) requestAnimationFrame(step)
    })
    scene.resize?.()
    seen.observe(el)
    sized.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      seen.disconnect()
      sized.disconnect()
      scene.stop?.()
    }
    // The scene is built once, from the section itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
