import { describe, expect, it } from 'vitest'
import {
  getFollowDistance,
  getFollowElementTarget,
  reduceFollow,
  settleFollow,
} from '../src/follow'
import type { FollowRules, FollowState } from '../src/follow'

const at = (position: number, max = 1000) => ({ position, target: max, max })
const rules = (overrides: Partial<FollowRules> = {}): FollowRules => ({
  following: true,
  kind: 'end',
  threshold: 16,
  reattach: true,
  ...overrides,
})
/** The changes the readings report, applied as an uncontrolled value is. */
const run = (start: FollowState, readings: ReturnType<typeof at>[], given = rules()) => {
  let state = start
  let { following } = given
  const changes: boolean[] = []
  for (const reading of readings) {
    const step = reduceFollow(state, reading, { ...given, following })
    state = step.state
    if (step.change !== null) {
      following = step.change
      changes.push(step.change)
    }
  }
  return changes
}

describe('reduceFollow at the end', () => {
  it('releases once the reader is past the threshold, and not within it', () => {
    expect(run(settleFollow(at(1000)), [at(984)])).toEqual([])
    expect(run(settleFollow(at(1000)), [at(983)])).toEqual([false])
  })

  it('adds up small scrolls while the end moves away', () => {
    let state = settleFollow(at(1000))
    state = reduceFollow(state, at(990), rules()).state
    // The component wrote the new end between the two scrolls.
    state = settleFollow(at(1100, 1100), state.away)
    expect(reduceFollow(state, at(1090, 1100), rules()).change).toBe(false)
  })

  it('releases past the threshold after a small scroll back toward the end', () => {
    expect(run(settleFollow(at(1000)), [at(985), at(986), at(984)])).toEqual([])
    expect(run(settleFollow(at(1000)), [at(985), at(986), at(980)])).toEqual([false])
  })

  it('takes the way back off what small scrolls added up', () => {
    const last = settleFollow(at(1100, 1100), -10)
    const back = reduceFollow(settleFollow(at(1090, 1100), -20), at(1095, 1100), rules()).state
    expect(back.away).toBe(-15)
    expect(reduceFollow(last, at(1093, 1100), rules()).change).toBe(false)
  })

  it('starts over once the reader is back at the end', () => {
    const start = settleFollow(at(1100, 1100), -10)
    expect(run(start, [at(1095, 1100), at(1100, 1100), at(1090, 1100)])).toEqual([])
  })

  it('stays while the content grows with no scroll', () => {
    expect(run(settleFollow(at(1000)), [at(1000, 5000)])).toEqual([])
  })

  it('stays when the content shrinks and the browser clamps the position', () => {
    expect(run(settleFollow(at(1000)), [at(400, 400)])).toEqual([])
  })

  it('is released by a scroll made while the content shrinks', () => {
    expect(run(settleFollow(at(1000)), [at(0, 400)])).toEqual([false])
    expect(run(settleFollow(at(1000)), [at(390, 400)])).toEqual([])
  })

  it('follows again on a scroll back within the threshold', () => {
    const released = settleFollow(at(500))
    expect(run(released, [at(983)], rules({ following: false }))).toEqual([])
    expect(run(released, [at(984)], rules({ following: false }))).toEqual([true])
  })

  it('does not follow again where `reattach` is off', () => {
    const given = rules({ following: false, reattach: false })
    expect(run(settleFollow(at(500)), [at(1000)], given)).toEqual([])
  })

  it('stays released at the end when the app released it there', () => {
    const given = rules({ following: false })
    expect(run(settleFollow(at(1000)), [at(1000), at(1000, 1100)], given)).toEqual([])
  })

  it('follows again when the content shrinks to the reader', () => {
    const given = rules({ following: false })
    expect(run(settleFollow(at(500)), [at(500, 500)], given)).toEqual([true])
  })
})

describe('reduceFollow at an element', () => {
  const near = (position: number) => ({ position, target: 500, max: 1000 })
  const given = rules({ kind: 'element', reattach: false })

  it.each([
    { name: 'up', to: 480 },
    { name: 'down', to: 520 },
  ])('is released by a scroll $name', ({ to }) => {
    expect(run(settleFollow(near(500)), [near(to)], given)).toEqual([false])
  })

  it('stays when the target moves', () => {
    const next = { position: 500, target: 900, max: 1000 }
    expect(run(settleFollow(near(500)), [next], given)).toEqual([])
  })
})

describe('getFollowDistance', () => {
  it('is zero past the end and signed away for an element', () => {
    expect(getFollowDistance({ position: 1010, target: 1000, max: 1000 })).toBe(0)
    expect(getFollowDistance({ position: 1010, target: 1000, max: 1010 }, 'element')).toBe(10)
  })
})

describe('getFollowElementTarget', () => {
  const box = { position: 300, max: 1000, viewport: 200, align: 0 }

  it('keeps the position while the element is fully in view', () => {
    expect(getFollowElementTarget({ ...box, start: 0, end: 200 })).toBe(300)
    expect(getFollowElementTarget({ ...box, start: 10, end: 210 })).toBe(310)
  })

  it('places the start at `align`, within the scroll range', () => {
    expect(getFollowElementTarget({ ...box, align: 0.5, start: 400, end: 440 })).toBe(600)
    expect(getFollowElementTarget({ ...box, start: 900, end: 940 })).toBe(1000)
    expect(getFollowElementTarget({ ...box, start: -400, end: -360 })).toBe(0)
  })
})
