import { describe, expect, it } from 'vitest'
import { APPROACH, BLOCK, LOAD_FROM, LOAD_TO, SIGN_EVERY, cityAt, loadAt, signsAt } from './load'

const steps = Array.from({ length: 201 }, (_, i) => i / 200)

describe('the load section', () => {
  it('starts with one request and ends with ten thousand', () => {
    expect(loadAt(0).requests).toBe(1)
    expect(loadAt(1).requests).toBe(10_000)
  })
  it('only ever drives forwards, without jumps', () => {
    const drive = steps.map((p) => loadAt(p).drive)
    expect(drive[0]).toBe(LOAD_FROM)
    expect(drive.at(-1)).toBe(LOAD_TO)
    drive.slice(1).forEach((d, i) => {
      expect(d).toBeGreaterThanOrEqual(drive[i])
      expect(d - drive[i]).toBeLessThan(6)
    })
  })
  it('stands still while it fails, and flows again at the end', () => {
    expect(loadAt(0.42).speed).toBeLessThan(0.05)
    expect(loadAt(0.6).cut).toBe(1)
    expect(loadAt(1)).toMatchObject({ jam: 0, cut: 0, lanes: 1, count: 1, speed: 1.5 })
  })
  it('acts out the four phrases in order', () => {
    const beats = steps.map((p) => loadAt(p).beat)
    expect([...new Set(beats)]).toEqual([0, 1, 2, 3])
    expect(beats).toEqual([...beats].sort())
  })
})

describe('the overhead signs', () => {
  it('drives forwards past every one', () => {
    const drive = steps.map((p) => signsAt(p, 4))
    expect(drive[0]).toBe(0)
    expect(drive.at(-1)).toBeCloseTo(SIGN_EVERY * 4)
    drive.slice(1).forEach((d, i) => expect(d).toBeGreaterThanOrEqual(drive[i]))
  })
  it('spends half of each stretch at reading distance', () => {
    const reading = steps.filter((p) => {
      const left = SIGN_EVERY - (signsAt(p, 4) % SIGN_EVERY)
      return left >= 16.9 && left <= 27.1
    })
    expect(reading.length / steps.length).toBeGreaterThan(0.45)
  })
})

describe('the city', () => {
  it('drives forwards through every block, without jumps', () => {
    const at = steps.map((p) => cityAt(p, 6))
    expect(at[0]).toEqual({ block: 0, drive: 0 })
    expect(at.at(-1)!.block).toBe(5)
    expect(at.at(-1)!.drive).toBeCloseTo(APPROACH + BLOCK * 5 + 6)
    at.slice(1).forEach((a, i) => {
      expect(a.drive).toBeGreaterThanOrEqual(at[i].drive)
      expect(a.drive - at[i].drive).toBeLessThan(10)
    })
  })
  it('spends more than half of each block where its signs can be read', () => {
    const reading = steps.filter((p) => {
      const { block, drive } = cityAt(p, 6)
      return drive >= APPROACH + block * BLOCK - 0.1
    })
    expect(reading.length / steps.length).toBeGreaterThan(0.5)
  })
})
