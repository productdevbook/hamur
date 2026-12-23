import { describe, expect, it } from 'vitest'
import {
  applyDirectionalDamping,
  canSwipeFromScrollEdge,
  getCandidateSwipeDirection,
  getDisplacement,
  getSwipeAllowance,
  getSwipeAxisLock,
  getSwipeProgress,
  getSwipeReleaseVelocity,
  getValidTimeStamp,
  hasPrimaryMouseButton,
  pickDismissDirection,
  recordDragSample,
  updateSwipeCancelBaseline,
} from '../src/swipe'

describe('swipe', () => {
  it.each([
    { direction: 'up', expected: -5 },
    { direction: 'down', expected: 5 },
    { direction: 'left', expected: -3 },
    { direction: 'right', expected: 3 },
  ] as const)('measures the displacement toward $direction', ({ direction, expected }) => {
    expect(getDisplacement(direction, 3, 5)).toBe(expected)
  })

  it('accepts only positive finite timestamps', () => {
    expect(getValidTimeStamp(12)).toBe(12)
    expect(getValidTimeStamp(0)).toBe(null)
    expect(getValidTimeStamp(Number.NaN)).toBe(null)
    expect(getValidTimeStamp(Number.POSITIVE_INFINITY)).toBe(null)
  })

  it('tells the primary button from the others', () => {
    expect(hasPrimaryMouseButton(1)).toBe(true)
    expect(hasPrimaryMouseButton(3)).toBe(true)
    expect(hasPrimaryMouseButton(2)).toBe(false)
    expect(hasPrimaryMouseButton(0)).toBe(false)
  })

  describe('applyDirectionalDamping', () => {
    it('keeps the allowed direction and damps the opposite one', () => {
      const allowance = getSwipeAllowance(['down'])
      expect(applyDirectionalDamping(0, 100, allowance)).toEqual({ x: 0, y: 100 })
      expect(applyDirectionalDamping(0, -100, allowance)).toEqual({ x: 0, y: -10 })
    })

    it('damps an axis the swipe does not use', () => {
      const allowance = getSwipeAllowance(['down'])
      expect(applyDirectionalDamping(-49, 0, allowance).x).toBe(-7)
    })

    it('keeps both ways of an axis allowed in both', () => {
      const allowance = getSwipeAllowance(['down', 'up'])
      expect(applyDirectionalDamping(0, -100, allowance).y).toBe(-100)
    })
  })

  describe('canSwipeFromScrollEdge', () => {
    const scroller = (scrollTop: number) => ({
      scrollTop,
      scrollLeft: 0,
      scrollHeight: 300,
      clientHeight: 100,
      scrollWidth: 100,
      clientWidth: 100,
    })

    it('allows a downward swipe at the top and an upward one at the bottom', () => {
      const both = getSwipeAllowance(['down', 'up'])
      expect(canSwipeFromScrollEdge(scroller(0), 0, 10, both)).toBe(true)
      expect(canSwipeFromScrollEdge(scroller(50), 0, 10, both)).toBe(false)
      expect(canSwipeFromScrollEdge(scroller(200), 0, -10, both)).toBe(true)
      expect(canSwipeFromScrollEdge(scroller(50), 0, -10, both)).toBe(false)
    })

    it('refuses a direction that is not allowed', () => {
      expect(canSwipeFromScrollEdge(scroller(0), 0, 10, getSwipeAllowance(['up']))).toBe(false)
    })

    it('has no answer without movement', () => {
      expect(canSwipeFromScrollEdge(scroller(0), 0, 0, getSwipeAllowance(['down']))).toBe(null)
    })
  })

  describe('release velocity', () => {
    it('keeps the last moving sample when a stationary move precedes the release', () => {
      const state = {
        lastSample: null as { x: number; y: number; time: number } | null,
        hasStationarySample: false,
        velocity: { x: 0, y: 0 },
      }
      recordDragSample(state, { x: 0, y: 0 }, 100)
      recordDragSample(state, { x: 0, y: 40 }, 120)
      expect(state.velocity).toEqual({ x: 0, y: 2 })

      recordDragSample(state, { x: 0, y: 40.2 }, 130)
      expect(state.velocity).toEqual({ x: 0, y: 2 })
      expect(state.lastSample).toEqual({ x: 0, y: 40, time: 120 })

      recordDragSample(state, { x: 0, y: 40.4 }, 140)
      expect(state.velocity.y).toBeCloseTo(0.02)
    })

    it('ignores a sample without a usable timestamp', () => {
      const state = { lastSample: null, hasStationarySample: false, velocity: { x: 0, y: 0 } }
      recordDragSample(state, { x: 1, y: 1 }, null)
      expect(state.lastSample).toBe(null)
    })

    it('averages over the gesture and reads the release from the last sample', () => {
      const result = getSwipeReleaseVelocity({
        startTime: 100,
        endTime: 300,
        deltaX: 0,
        deltaY: 100,
        dragOffset: { x: 0, y: 100 },
        lastSample: { x: 0, y: 80, time: 290 },
        lastVelocity: { x: 0, y: 1 },
      })
      expect(result.velocityY).toBe(0.5)
      expect(result.releaseVelocityY).toBe(2)
    })

    it('expires the release velocity when the last sample is stale', () => {
      const result = getSwipeReleaseVelocity({
        startTime: 100,
        endTime: 500,
        deltaX: 0,
        deltaY: 100,
        dragOffset: { x: 0, y: 100 },
        lastSample: { x: 0, y: 80, time: 200 },
        lastVelocity: { x: 0, y: 1 },
      })
      expect(result.releaseVelocityX).toBe(0)
      expect(result.releaseVelocityY).toBe(0)
    })

    it('has no average velocity without a duration', () => {
      const result = getSwipeReleaseVelocity({
        startTime: null,
        endTime: 500,
        deltaX: 10,
        deltaY: 10,
        dragOffset: { x: 10, y: 10 },
        lastSample: null,
        lastVelocity: { x: 0, y: 0 },
      })
      expect(result.velocityX).toBe(0)
      expect(result.velocityY).toBe(0)
    })

    it('floors a very short duration at 50ms', () => {
      const result = getSwipeReleaseVelocity({
        startTime: 100,
        endTime: 110,
        deltaX: 0,
        deltaY: 100,
        dragOffset: { x: 0, y: 100 },
        lastSample: null,
        lastVelocity: { x: 0, y: 0 },
      })
      expect(result.velocityY).toBe(2)
    })
  })

  describe('getSwipeProgress', () => {
    it('is the fraction of the size covered along the direction', () => {
      expect(getSwipeProgress('down', 0, 50, { width: 200, height: 200 }, 1)).toBe(0.25)
      expect(getSwipeProgress('right', 100, 0, { width: 200, height: 400 }, 1)).toBe(0.5)
    })

    it('accounts for the scale of the element', () => {
      expect(getSwipeProgress('down', 0, 50, { width: 200, height: 200 }, 0.5)).toBe(0.5)
    })

    it('is 0 without a direction, a size or a forward drag', () => {
      expect(getSwipeProgress(undefined, 0, 50, { width: 200, height: 200 }, 1)).toBe(0)
      expect(getSwipeProgress('down', 0, 50, { width: 200, height: 0 }, 1)).toBe(0)
      expect(getSwipeProgress('down', 0, -50, { width: 200, height: 200 }, 1)).toBe(0)
    })

    it('treats a zero scale as 1', () => {
      expect(getSwipeProgress('down', 0, 50, { width: 200, height: 200 }, 0)).toBe(0.25)
    })
  })

  it('picks the first direction that passed the threshold', () => {
    expect(pickDismissDirection(['down', 'up'], 0, 50, 40)).toBe('down')
    expect(pickDismissDirection(['down', 'up'], 0, -50, 40)).toBe('up')
    expect(pickDismissDirection(['down', 'up'], 0, 40, 40)).toBe(undefined)
  })

  it('reads the intended direction from the dominant axis', () => {
    expect(getCandidateSwipeDirection(10, 3)).toBe('right')
    expect(getCandidateSwipeDirection(-10, 3)).toBe('left')
    expect(getCandidateSwipeDirection(3, 10)).toBe('down')
    expect(getCandidateSwipeDirection(3, -10)).toBe('up')
    expect(getCandidateSwipeDirection(5, 5)).toBe('right')
  })

  it.each([
    { along: 5, across: 0, axis: null },
    { along: 6, across: 0, axis: 'along' },
    { along: -9, across: 6, axis: 'along' },
    { along: 8, across: 6, axis: null },
    { along: 10, across: -10, axis: null },
    { along: 3, across: -6, axis: 'across' },
  ] as const)('gives a drag of $along and $across to $axis', ({ along, across, axis }) => {
    expect(getSwipeAxisLock(along, across)).toBe(axis)
  })

  it('moves the cancel baseline along with a reversing pointer', () => {
    const baseline = { x: 0, y: 0 }
    expect(updateSwipeCancelBaseline(baseline, { x: 0, y: 50 }, { x: 0, y: 5 })).toEqual(baseline)
    expect(updateSwipeCancelBaseline({ x: 0, y: 100 }, { x: 0, y: 80 }, { x: 0, y: -5 })).toEqual({
      x: 0,
      y: 100,
    })
    expect(updateSwipeCancelBaseline({ x: 0, y: 100 }, { x: 0, y: 120 }, { x: 0, y: -5 })).toEqual({
      x: 0,
      y: 120,
    })
    expect(updateSwipeCancelBaseline({ x: 50, y: 0 }, { x: 40, y: 0 }, { x: 5, y: 0 })).toEqual({
      x: 40,
      y: 0,
    })
  })
})
