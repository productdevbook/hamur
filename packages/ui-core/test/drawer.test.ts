import { describe, expect, it } from 'vitest'
import {
  closestSnapPointIndex,
  getBaseSwipeThreshold,
  getDrawerReleaseDecision,
  getDrawerSnapReleaseDecision,
  getDrawerSwipeDirections,
  getSnapPointProgress,
  getSnapPointRange,
  getSnapPointSwipeMovement,
  getSwipeAreaTouchAction,
  getSwipeReleaseScalar,
  resolveActiveSnapPoint,
  resolveRootActiveSnapPoint,
  resolveSnapPointValue,
  resolveSnapPoints,
} from '../src/drawer'
import type { ResolvedDrawerSnapPoint } from '../src/drawer'

describe('drawer', () => {
  describe('resolveSnapPointValue', () => {
    it.each([
      { name: 'a fraction', value: 0.5, expected: 400 },
      { name: 'a number above 1 as pixels', value: 300, expected: 300 },
      { name: 'a px string', value: '148px', expected: 148 },
      { name: 'a rem string', value: '10rem', expected: 160 },
      { name: 'a string with another unit', value: '10em', expected: null },
      { name: 'a non-finite number', value: Number.NaN, expected: null },
    ])('resolves $name', ({ value, expected }) => {
      expect(resolveSnapPointValue(value, 800, 16)).toBe(expected)
    })

    it('cannot resolve without a viewport height', () => {
      expect(resolveSnapPointValue(0.5, 0, 16)).toBe(null)
      expect(resolveSnapPointValue(0.5, Number.NaN, 16)).toBe(null)
    })
  })

  it('finds the closest value, or -1 for none', () => {
    expect(closestSnapPointIndex([0, 100, 300], 120)).toBe(1)
    expect(closestSnapPointIndex([0, 100, 300], 250)).toBe(2)
    expect(closestSnapPointIndex([], 5)).toBe(-1)
  })

  it('damps the swipe movement past the fully open edge', () => {
    expect(getSnapPointSwipeMovement(100, 50)).toBe(50)
    expect(getSnapPointSwipeMovement(100, -100)).toBe(-100)
    expect(getSnapPointSwipeMovement(100, -125)).toBe(-5 - 100)
  })

  describe('resolveSnapPoints', () => {
    it('clamps heights to the popup and viewport and derives offsets; of two clamped to the same height the later one stays', () => {
      const points = resolveSnapPoints([0.25, 1, 2000], 800, 600, 16)
      expect(points.map((point) => [point.value, point.height, point.offset])).toEqual([
        [0.25, 200, 400],
        [2000, 600, 0],
      ])
    })

    it('drops a point within a pixel of a later one', () => {
      const points = resolveSnapPoints(['300px', '300.5px', 0.5], 800, 800, 16)
      expect(points.map((point) => point.value)).toEqual(['300.5px', 0.5])
    })

    it('resolves nothing without measurements or snap points', () => {
      expect(resolveSnapPoints([0.5], 0, 600, 16)).toEqual([])
      expect(resolveSnapPoints([0.5], 800, 0, 16)).toEqual([])
      expect(resolveSnapPoints([], 800, 600, 16)).toEqual([])
      expect(resolveSnapPoints(undefined, 800, 600, 16)).toEqual([])
    })
  })

  describe('resolveActiveSnapPoint', () => {
    const resolved = resolveSnapPoints([0.25, 0.75], 800, 800, 16)

    it('returns the exact match', () => {
      expect(resolveActiveSnapPoint(0.75, resolved, 800, 800, 16)).toBe(resolved[1])
    })

    it('falls back to the closest height for a dropped point', () => {
      expect(resolveActiveSnapPoint('560px', resolved, 800, 800, 16)).toBe(resolved[1])
      expect(resolveActiveSnapPoint('230px', resolved, 800, 800, 16)).toBe(resolved[0])
    })

    it('has none for a null or invalid point', () => {
      expect(resolveActiveSnapPoint(null, resolved, 800, 800, 16)).toBe(undefined)
      expect(resolveActiveSnapPoint('abc', resolved, 800, 800, 16)).toBe(undefined)
    })
  })

  describe('resolveRootActiveSnapPoint', () => {
    it('keeps a controlled value', () => {
      expect(
        resolveRootActiveSnapPoint({
          activeSnapPoint: 0.9,
          isControlled: true,
          snapPoints: [0.5, 1],
          defaultSnapPoint: 0.5,
        }),
      ).toBe(0.9)
    })

    it('falls back to the default for a point that is not listed', () => {
      expect(
        resolveRootActiveSnapPoint({
          activeSnapPoint: 0.9,
          isControlled: false,
          snapPoints: [0.5, 1],
          defaultSnapPoint: 0.5,
        }),
      ).toBe(0.5)
      expect(
        resolveRootActiveSnapPoint({
          activeSnapPoint: null,
          isControlled: false,
          snapPoints: [0.5, 1],
          defaultSnapPoint: 0.5,
        }),
      ).toBe(0.5)
    })

    it('keeps a listed point, and any point when there are no snap points', () => {
      expect(
        resolveRootActiveSnapPoint({
          activeSnapPoint: 1,
          isControlled: false,
          snapPoints: [0.5, 1],
          defaultSnapPoint: 0.5,
        }),
      ).toBe(1)
      expect(
        resolveRootActiveSnapPoint({
          activeSnapPoint: 7,
          isControlled: false,
          snapPoints: undefined,
          defaultSnapPoint: null,
        }),
      ).toBe(7)
    })
  })

  describe('snap point range and progress', () => {
    const resolved = resolveSnapPoints([0.25, 0.75], 800, 800, 16)

    it('is the distance between the two smallest offsets of a vertical drawer', () => {
      expect(getSnapPointRange([0.25, 0.75], resolved, 'down')).toEqual({
        minOffset: 200,
        range: 400,
      })
      expect(getSnapPointRange([0.25, 0.75], resolved, 'left')).toBe(null)
      expect(getSnapPointRange([0.25], resolved, 'down')).toBe(null)
      expect(getSnapPointRange([0.25, 0.75], resolved.slice(0, 1), 'down')).toBe(null)
    })

    it('clamps the progress and guards an empty range', () => {
      const range = { minOffset: 200, range: 400 }
      expect(getSnapPointProgress(400, range)).toBe(0.5)
      expect(getSnapPointProgress(0, range)).toBe(0)
      expect(getSnapPointProgress(900, range)).toBe(1)
      expect(getSnapPointProgress(300, { minOffset: 300, range: 0 })).toBe(0)
    })
  })

  it('swipes both ways on a vertical drawer with snap points', () => {
    expect(getDrawerSwipeDirections('down', true)).toEqual(['down', 'up'])
    expect(getDrawerSwipeDirections('up', true)).toEqual(['up', 'down'])
    expect(getDrawerSwipeDirections('down', false)).toEqual(['down'])
    expect(getDrawerSwipeDirections('left', true)).toEqual(['left'])
  })

  it('leaves the cross axis to native scrolling in the swipe area', () => {
    expect(getSwipeAreaTouchAction('left')).toBe('pan-y')
    expect(getSwipeAreaTouchAction('down')).toBe('pan-x')
  })

  describe('getSwipeReleaseScalar', () => {
    const base = {
      size: 400,
      direction: 'down' as const,
      snapPointBaseOffset: 0,
      deltaX: 0,
      deltaY: 100,
      velocityX: 0,
      velocityY: 0,
      releaseVelocityX: 0,
      releaseVelocityY: 1,
    }

    it('scales the exit by the time the remaining distance takes', () => {
      // 300px left at 1px/ms is 300ms: (300 - 80) / (360 - 80) of the way from 0.1 to 1.
      expect(getSwipeReleaseScalar(base)).toBeCloseTo(0.1 + (220 / 280) * 0.9)
    })

    it('falls back to the average velocity without a release velocity', () => {
      expect(getSwipeReleaseScalar({ ...base, releaseVelocityY: 0, velocityY: 4 })).toBeCloseTo(0.1)
    })

    it('adds the snap point offset to the translation', () => {
      const without = getSwipeReleaseScalar(base)!
      const withOffset = getSwipeReleaseScalar({ ...base, snapPointBaseOffset: 100 })!
      expect(withOffset).toBeLessThan(without)
    })

    it('has none for a slow release, a zero size or nothing left to travel', () => {
      expect(getSwipeReleaseScalar({ ...base, releaseVelocityY: 0.1 })).toBe(null)
      expect(getSwipeReleaseScalar({ ...base, size: 0 })).toBe(null)
      expect(getSwipeReleaseScalar({ ...base, deltaY: 400 })).toBe(null)
    })
  })

  it('dismisses past half the popup, at least 10px', () => {
    expect(getBaseSwipeThreshold(400)).toBe(200)
    expect(getBaseSwipeThreshold(8)).toBe(10)
  })

  describe('getDrawerReleaseDecision', () => {
    const base = {
      direction: 'down' as const,
      deltaX: 0,
      deltaY: 0,
      velocityX: 0,
      velocityY: 0,
      popupSize: 400,
    }

    it('cancels a release that did not move toward dismissal', () => {
      expect(getDrawerReleaseDecision({ ...base, deltaY: -20 })).toBe('cancel')
      expect(getDrawerReleaseDecision(base)).toBe('cancel')
    })

    it('closes on a fast flick even for a short drag', () => {
      expect(getDrawerReleaseDecision({ ...base, deltaY: 20, velocityY: 0.5 })).toBe('close')
    })

    it('closes past the threshold and stays before it', () => {
      expect(getDrawerReleaseDecision({ ...base, deltaY: 201 })).toBe('close')
      expect(getDrawerReleaseDecision({ ...base, deltaY: 200 })).toBe('stay')
    })
  })

  describe('getDrawerSnapReleaseDecision', () => {
    const resolvedSnapPoints: ResolvedDrawerSnapPoint[] = [
      { value: 0.25, height: 200, offset: 600 },
      { value: 0.5, height: 400, offset: 400 },
      { value: 1, height: 800, offset: 0 },
    ]
    const base = {
      swipeDirection: 'down' as const,
      deltaY: 0,
      velocityY: 0,
      releaseVelocityY: 0,
      activeSnapPointOffset: 400,
      popupHeight: 800,
      resolvedSnapPoints,
      snapToSequentialPoints: false,
    }

    it('settles on the closest snap point to where the drag ended', () => {
      expect(getDrawerSnapReleaseDecision({ ...base, deltaY: -350 })).toEqual({
        type: 'settle',
        snapPoint: resolvedSnapPoints[2],
      })
      expect(getDrawerSnapReleaseDecision({ ...base, deltaY: 80 })).toEqual({
        type: 'settle',
        snapPoint: resolvedSnapPoints[1],
      })
    })

    it('closes when the drag ends nearer the closed edge than a snap point', () => {
      const decision = getDrawerSnapReleaseDecision({ ...base, deltaY: 380 })
      expect(decision.type).toBe('close')
    })

    it('closes on a fast drag toward dismissal', () => {
      const decision = getDrawerSnapReleaseDecision({
        ...base,
        deltaY: 60,
        releaseVelocityY: 0.6,
        velocityY: 0.6,
      })
      expect(decision.type).toBe('close')
    })

    it('lets velocity carry the settle to a farther snap point', () => {
      expect(
        getDrawerSnapReleaseDecision({
          ...base,
          deltaY: -60,
          releaseVelocityY: -1,
          velocityY: -1,
        }),
      ).toEqual({ type: 'settle', snapPoint: resolvedSnapPoints[2] })
    })

    it('ignores a release velocity that reverses a long drag', () => {
      expect(
        getDrawerSnapReleaseDecision({
          ...base,
          deltaY: 80,
          releaseVelocityY: -2,
          velocityY: 0,
        }),
      ).toEqual({ type: 'settle', snapPoint: resolvedSnapPoints[1] })
    })

    it('mirrors the axis for a drawer that dismisses upward', () => {
      expect(getDrawerSnapReleaseDecision({ ...base, swipeDirection: 'up', deltaY: 350 })).toEqual({
        type: 'settle',
        snapPoint: resolvedSnapPoints[2],
      })
    })

    describe('with sequential snap points', () => {
      const sequential = { ...base, snapToSequentialPoints: true }

      it('moves one snap point with a fast flick instead of skipping', () => {
        expect(
          getDrawerSnapReleaseDecision({
            ...sequential,
            deltaY: -60,
            releaseVelocityY: -3,
            velocityY: -3,
          }),
        ).toEqual({ type: 'settle', snapPoint: resolvedSnapPoints[2] })
        expect(
          getDrawerSnapReleaseDecision({
            ...sequential,
            activeSnapPointOffset: 0,
            deltaY: 60,
            releaseVelocityY: 3,
            velocityY: 3,
          }),
        ).toEqual({ type: 'settle', snapPoint: resolvedSnapPoints[1] })
      })

      it('closes on a fast flick toward the closed edge from the last snap point', () => {
        const decision = getDrawerSnapReleaseDecision({
          ...sequential,
          activeSnapPointOffset: 600,
          deltaY: 60,
          releaseVelocityY: 3,
          velocityY: 3,
        })
        expect(decision.type).toBe('close')
      })

      it('lets the drag distance alone decide without a flick', () => {
        expect(getDrawerSnapReleaseDecision({ ...sequential, deltaY: -300 })).toEqual({
          type: 'settle',
          snapPoint: resolvedSnapPoints[2],
        })
      })
    })
  })
})
