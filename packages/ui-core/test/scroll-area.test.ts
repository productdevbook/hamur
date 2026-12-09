import { describe, expect, it } from 'vitest'
import {
  computeScrollAreaLayout,
  getHiddenState,
  getMaxThumbOffset,
  getOverscrollThumb,
  getScrollAreaRootState,
  getScrollbarWheelScrollPosition,
  getThumbDragScrollPosition,
  getTrackPressScrollPosition,
  getViewportTabIndex,
  isSameViewportMetrics,
  MIN_THUMB_SIZE,
  normalizeOverflowEdgeThreshold,
  pickState,
  scrollAreaStateAttributesMapping,
} from '../src/scroll-area'
import { normalizeScrollOffset } from '../src/scroll-edges'
import type { ScrollAreaMeasurement } from '../src/scroll-area'

const measurement: ScrollAreaMeasurement = {
  scrollHeight: 1000,
  scrollWidth: 400,
  clientHeight: 200,
  clientWidth: 400,
  scrollTop: 0,
  scrollLeft: 0,
  rtl: false,
  cornerSize: { width: 0, height: 0 },
  scrollbarX: null,
  scrollbarY: { offsetWidth: 10, offsetHeight: 200, paddingOffset: 0 },
  thumbXOffset: 0,
  thumbYOffset: 0,
  overflowEdgeThreshold: { xStart: 0, xEnd: 0, yStart: 0, yEnd: 0 },
}

describe('normalizeScrollOffset', () => {
  it.each([
    { name: 'no overflow', value: 5, max: 0, expected: 0 },
    { name: 'a value below the start', value: -3, max: 100, expected: 0 },
    { name: 'a value within a pixel of the start', value: 0.6, max: 100, expected: 0 },
    { name: 'a value within a pixel of the end', value: 99.4, max: 100, expected: 100 },
    { name: 'a value in the middle', value: 40.5, max: 100, expected: 40.5 },
    { name: 'a value past the end', value: 150, max: 100, expected: 100 },
    { name: 'a tiny range snapped to the start', value: 0.7, max: 1.5, expected: 0 },
    { name: 'a tiny range snapped to the end', value: 0.9, max: 1.5, expected: 1.5 },
  ])('keeps $name', ({ value, max, expected }) => {
    expect(normalizeScrollOffset(value, max)).toBe(expected)
  })
})

describe('scroll area state', () => {
  it('normalizes the overflow edge threshold', () => {
    expect(normalizeOverflowEdgeThreshold(undefined)).toEqual({
      xStart: 0,
      xEnd: 0,
      yStart: 0,
      yEnd: 0,
    })
    expect(normalizeOverflowEdgeThreshold(8)).toEqual({ xStart: 8, xEnd: 8, yStart: 8, yEnd: 8 })
    expect(normalizeOverflowEdgeThreshold({ xEnd: 4, yStart: -2 })).toEqual({
      xStart: 0,
      xEnd: 4,
      yStart: 0,
      yEnd: 0,
    })
  })

  it('hides an axis the viewport shows whole', () => {
    expect(
      getHiddenState({ clientHeight: 100, scrollHeight: 100, clientWidth: 50, scrollWidth: 80 }),
    ).toEqual({ y: true, x: false, corner: true })
    expect(
      getHiddenState({ clientHeight: 100, scrollHeight: 200, clientWidth: 50, scrollWidth: 80 }),
    ).toEqual({ y: false, x: false, corner: false })
  })

  it('keeps the previous object for an equal state', () => {
    const prev = { width: 1, height: 2 }
    expect(pickState(prev, { width: 1, height: 2 })).toBe(prev)
    const next = { width: 1, height: 3 }
    expect(pickState(prev, next)).toBe(next)
  })

  it('derives the root state and its data attributes', () => {
    const state = getScrollAreaRootState({
      scrollingX: false,
      scrollingY: true,
      hiddenState: { x: true, y: false, corner: true },
      overflowEdges: { xStart: false, xEnd: false, yStart: true, yEnd: false },
    })
    expect(state).toEqual({
      scrolling: true,
      hasOverflowX: false,
      hasOverflowY: true,
      overflowXStart: false,
      overflowXEnd: false,
      overflowYStart: true,
      overflowYEnd: false,
      cornerHidden: true,
    })
    expect(scrollAreaStateAttributesMapping.hasOverflowY?.(true)).toEqual({
      'data-has-overflow-y': '',
    })
    expect(scrollAreaStateAttributesMapping.hasOverflowY?.(false)).toBe(null)
    expect(scrollAreaStateAttributesMapping.cornerHidden?.(true)).toBe(null)
  })

  it('keeps a viewport that does not scroll out of the tab order', () => {
    expect(getViewportTabIndex({ x: true, y: true, corner: true })).toBe(-1)
    expect(getViewportTabIndex({ x: true, y: false, corner: true })).toBe(0)
  })

  it('compares the viewport metrics with the last measurement', () => {
    const viewport = { clientHeight: 1, scrollHeight: 2, clientWidth: 3, scrollWidth: 4 }
    expect(isSameViewportMetrics([1, 2, 3, 4], viewport)).toBe(true)
    expect(isSameViewportMetrics([1, 2, 3, 5], viewport)).toBe(false)
    expect(isSameViewportMetrics([NaN, NaN, NaN, NaN], viewport)).toBe(false)
  })
})

describe('computeScrollAreaLayout', () => {
  it('sizes the thumb by the visible ratio and slides it with the scroll', () => {
    const top = computeScrollAreaLayout(measurement)
    expect(top.hiddenState).toEqual({ y: false, x: true, corner: true })
    expect(top.thumbSize.height).toBe(40)
    expect(top.thumbY).toEqual({ size: 40, sizeOverride: null, translate: 0 })
    expect(top.thumbX).toBe(null)
    expect(top.overflowEdges).toEqual({ xStart: false, xEnd: false, yStart: false, yEnd: true })

    const middle = computeScrollAreaLayout({ ...measurement, scrollTop: 400 })
    // 400 of 800 scrolled: half of the 160px the thumb can travel.
    expect(middle.thumbY?.translate).toBe(80)
    expect(middle.overflowMetrics).toEqual({ xStart: 0, xEnd: 0, yStart: 400, yEnd: 400 })
    expect(middle.overflowEdges.yStart).toBe(true)
    expect(middle.overflowEdges.yEnd).toBe(true)
  })

  it('honors the overflow edge threshold', () => {
    const layout = computeScrollAreaLayout({
      ...measurement,
      scrollTop: 10,
      overflowEdgeThreshold: { xStart: 0, xEnd: 0, yStart: 20, yEnd: 0 },
    })
    expect(layout.overflowEdges.yStart).toBe(false)
  })

  it('never shrinks the thumb below its minimum', () => {
    const layout = computeScrollAreaLayout({ ...measurement, scrollHeight: 100000 })
    expect(layout.thumbSize.height).toBe(MIN_THUMB_SIZE)
  })

  it('sizes the corner from the scrollbars only when both axes overflow', () => {
    const both = computeScrollAreaLayout({
      ...measurement,
      scrollWidth: 800,
      scrollbarX: { offsetWidth: 400, offsetHeight: 12, paddingOffset: 0 },
    })
    expect(both.hiddenState.corner).toBe(false)
    expect(both.cornerSize).toEqual({ width: 10, height: 12 })
    expect(computeScrollAreaLayout(measurement).cornerSize).toEqual({ width: 0, height: 0 })
  })

  it('measures the horizontal thumb from the inline start in RTL', () => {
    const base = {
      ...measurement,
      scrollWidth: 800,
      scrollbarX: { offsetWidth: 400, offsetHeight: 12, paddingOffset: 0 },
      scrollbarY: null,
      scrollHeight: 200,
    }
    const ltr = computeScrollAreaLayout({ ...base, scrollLeft: 200 })
    const rtl = computeScrollAreaLayout({ ...base, rtl: true, scrollLeft: -200 })
    expect(ltr.thumbX?.translate).toBeGreaterThan(0)
    expect(rtl.thumbX?.translate).toBe(-(ltr.thumbX?.translate ?? 0))
    expect(rtl.overflowMetrics.xStart).toBe(ltr.overflowMetrics.xStart)
  })
})

describe('getOverscrollThumb', () => {
  const base = { maxScroll: 800, content: 1000, size: 40, maxThumbOffset: 160 }

  it('leaves the size alone at rest', () => {
    expect(getOverscrollThumb({ ...base, scrollFromStart: 400 })).toEqual({
      sizeOverride: null,
      offset: 80,
    })
  })

  it('shrinks the thumb against the end edge and keeps it pinned', () => {
    const result = getOverscrollThumb({ ...base, scrollFromStart: 900 })
    expect(result.sizeOverride).toBeCloseTo(36.36, 1)
    // The full travel plus the shrink pushes the thumb to the end of the track.
    expect(result.offset).toBeCloseTo(160 + 40 - (result.sizeOverride ?? 0), 5)
  })

  it('shrinks the thumb against the start edge without moving it', () => {
    const result = getOverscrollThumb({ ...base, scrollFromStart: -100 })
    expect(result.sizeOverride).toBeLessThan(40)
    expect(result.offset).toBe(0)
  })
})

describe('pointer math', () => {
  it('maps a thumb drag to a scroll position without dividing by an empty track', () => {
    const base = { scrollableSize: 1000, viewportSize: 200, startScroll: 100 }
    expect(getThumbDragScrollPosition({ ...base, delta: 80, maxThumbOffset: 160 })).toBe(500)
    expect(getThumbDragScrollPosition({ ...base, delta: 80, maxThumbOffset: 0 })).toBe(100)
    expect(getThumbDragScrollPosition({ ...base, delta: 80, maxThumbOffset: -4 })).toBe(100)
  })

  it('computes the room the thumb has', () => {
    expect(
      getMaxThumbOffset({ trackSize: 200, thumbSize: 40, scrollbarOffset: 4, thumbOffset: 6 }),
    ).toBe(150)
  })

  it('jumps a track press to the pressed position, mirrored in RTL', () => {
    const base = {
      pointerPosition: 100,
      thumbSize: 40,
      thumbOffset: 0,
      scrollbarOffset: 0,
      trackSize: 200,
      scrollableSize: 1000,
      viewportSize: 200,
      vertical: false,
      rtl: false,
    }
    // The thumb centers on the press: 80 of 160px, half of the 800px scrollable.
    expect(getTrackPressScrollPosition(base)).toBe(400)
    expect(getTrackPressScrollPosition({ ...base, rtl: true })).toBe(-400)
    // The vertical track ignores the direction.
    expect(getTrackPressScrollPosition({ ...base, vertical: true, rtl: true })).toBe(400)
    expect(getTrackPressScrollPosition({ ...base, trackSize: 40 })).toBe(null)
  })

  it.each([
    { name: 'scrolls down', delta: 30, value: 10, max: 100, expected: 40, rtl: false },
    { name: 'clamps at the end', delta: 300, value: 10, max: 100, expected: 100, rtl: false },
    { name: 'chains at the end', delta: 5, value: 100, max: 100, expected: null, rtl: false },
    { name: 'chains at the start', delta: -5, value: 0, max: 100, expected: null, rtl: false },
    { name: 'ignores a zero delta', delta: 0, value: 10, max: 100, expected: null, rtl: false },
    {
      name: 'scrolls an RTL axis by its negative range',
      delta: -30,
      value: -10,
      max: 100,
      expected: -40,
      rtl: true,
    },
    { name: 'chains at the RTL start', delta: 5, value: 0, max: 100, expected: null, rtl: true },
  ])('wheel $name', ({ delta, value, max, expected, rtl }) => {
    expect(
      getScrollbarWheelScrollPosition({
        horizontal: rtl,
        rtl,
        ctrlKey: false,
        delta,
        scrollValue: value,
        maxScroll: max,
      }),
    ).toBe(expected)
  })

  it('leaves a ctrl wheel to the browser zoom', () => {
    expect(
      getScrollbarWheelScrollPosition({
        horizontal: false,
        rtl: false,
        ctrlKey: true,
        delta: 10,
        scrollValue: 0,
        maxScroll: 100,
      }),
    ).toBe(null)
  })
})
