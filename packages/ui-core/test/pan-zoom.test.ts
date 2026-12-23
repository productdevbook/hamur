import { describe, expect, it } from 'vitest'
import {
  clampFramePan,
  clampPanZoom,
  getFramePanDirections,
  getFramePanRange,
  getPanZoomDoubleTapZoom,
  getPanZoomKeyAction,
  getPanZoomSizes,
  getPanZoomWheelZoom,
  getZoomedFramePan,
} from '../src/pan-zoom'
import type { PanZoomFrame } from '../src/pan-zoom'

const frame = (given: Partial<PanZoomFrame> = {}): PanZoomFrame => ({
  viewport: { width: 400, height: 300 },
  content: { width: 400, height: 300 },
  center: { x: 200, y: 150 },
  ...given,
})
/** A tall picture in a wide box: 100px of empty box on each side at zoom 1. */
const letterboxed = frame({ content: { width: 200, height: 300 } })

/** Where a point of the content, from its centre at zoom 1, is in the box. */
const place = (of: PanZoomFrame, pan: { x: number; y: number }, zoom: number, x: number) =>
  of.center.x + pan.x + x * zoom

describe('getFramePanRange', () => {
  it('does not move at the fitted size and below it', () => {
    expect(getFramePanRange(frame(), 1)).toEqual({ minX: 0, maxX: 0, minY: 0, maxY: 0 })
    expect(getFramePanRange(frame(), 0.5)).toEqual({ minX: 0, maxX: 0, minY: 0, maxY: 0 })
  })

  it('stops where an edge of the content meets the edge of the box', () => {
    expect(getFramePanRange(frame(), 2)).toEqual({ minX: -200, maxX: 200, minY: -150, maxY: 150 })
  })

  it('moves a letterboxed content only on the axis it is larger on', () => {
    expect(clampFramePan({ x: 50, y: 500 }, letterboxed, 1.5)).toEqual({ x: 0, y: 75 })
    expect(getFramePanRange(letterboxed, 3)).toMatchObject({ minX: -100, maxX: 100 })
  })

  it('counts from where a content that is not centred is laid out', () => {
    const start = frame({ content: { width: 200, height: 300 }, center: { x: 100, y: 150 } })
    const { minX, maxX } = getFramePanRange(start, 3)
    expect(place(start, { x: maxX, y: 0 }, 3, -100)).toBe(0)
    expect(place(start, { x: minX, y: 0 }, 3, 100)).toBe(400)
    const { minX: rest } = getFramePanRange(start, 1.5)
    expect(place(start, { x: rest, y: 0 }, 1.5, -100)).toBe(0)
  })

  it('takes Infinity as an edge', () => {
    expect(clampFramePan({ x: -Infinity, y: 0 }, frame(), 2)).toEqual({ x: -200, y: 0 })
  })
})

describe('getZoomedFramePan', () => {
  it('keeps the point under the pointer still', () => {
    const point = { x: 300, y: 150 }
    const pan = getZoomedFramePan({
      frame: frame(),
      pan: { x: 0, y: 0 },
      zoom: 1,
      nextZoom: 2,
      point,
    })
    expect(pan).toEqual({ x: -100, y: 0 })
    expect(place(frame(), pan, 2, 100)).toBe(300)
  })

  it("moves the point to a pinch's new midpoint", () => {
    const pan = getZoomedFramePan({
      frame: frame(),
      pan: { x: 0, y: 0 },
      zoom: 1,
      nextZoom: 3,
      point: { x: 200, y: 150 },
      target: { x: 240, y: 110 },
    })
    expect(pan).toEqual({ x: 40, y: -40 })
  })

  it('stays inside the edges, and centred back at the fitted size', () => {
    const options = { frame: frame(), pan: { x: -200, y: 0 }, zoom: 2, point: { x: 400, y: 150 } }
    expect(getZoomedFramePan({ ...options, nextZoom: 1.5 })).toEqual({ x: -100, y: 0 })
    expect(getZoomedFramePan({ ...options, nextZoom: 1 })).toEqual({ x: 0, y: 0 })
  })
})

describe('getFramePanDirections', () => {
  it('leaves out the directions of the edges the view is at', () => {
    expect(getFramePanDirections({ x: 0, y: 0 }, frame(), 1)).toEqual([])
    expect(getFramePanDirections({ x: 0, y: 0 }, frame(), 2)).toEqual([
      'up',
      'down',
      'left',
      'right',
    ])
    expect(getFramePanDirections({ x: 200, y: -150 }, frame(), 2)).toEqual(['up', 'right'])
    expect(getFramePanDirections({ x: 0, y: 0 }, letterboxed, 1.5)).toEqual(['up', 'down'])
  })

  it('takes less than half a px from an edge as the edge', () => {
    expect(getFramePanDirections({ x: 199.7, y: 0 }, frame(), 2)).not.toContain('left')
    expect(getFramePanDirections({ x: 199, y: 0 }, frame(), 2)).toContain('left')
  })
})

describe('clampPanZoom', () => {
  it.each([
    { zoom: 9, min: 1, max: 4, expected: 4 },
    { zoom: 0.2, min: 0.5, max: 4, expected: 0.5 },
    { zoom: 3, min: 2, max: 1, expected: 2 },
    { zoom: 3, min: Number.NaN, max: 4, expected: 3 },
    { zoom: 3, min: 1, max: Number.NaN, expected: 1 },
    { zoom: Number.NaN, min: 1, max: 4, expected: 1 },
  ])('gives $expected for $zoom in $min to $max', ({ zoom, min, max, expected }) => {
    expect(clampPanZoom(zoom, min, max)).toBe(expected)
  })

  it('never gives zero', () => {
    expect(clampPanZoom(0, 0, 4)).toBeGreaterThan(0)
  })
})

describe('getPanZoomDoubleTapZoom', () => {
  it.each([
    { natural: 1200, fitted: 400, max: 4, expected: 3 },
    { natural: 500, fitted: 400, max: 4, expected: 2 },
    { natural: 0, fitted: 0, max: 4, expected: 2 },
    { natural: 4000, fitted: 400, max: 4, expected: 4 },
  ])('goes to $expected for $natural px shown at $fitted', ({ natural, fitted, max, expected }) => {
    expect(getPanZoomDoubleTapZoom(natural, fitted, max)).toBe(expected)
  })
})

describe('getPanZoomWheelZoom', () => {
  it('multiplies the zoom by a step for each notch, whatever the unit', () => {
    expect(getPanZoomWheelZoom(2, { deltaY: -100, deltaMode: 0 }, 0.5, 300)).toBeCloseTo(3)
    expect(getPanZoomWheelZoom(3, { deltaY: 100, deltaMode: 0 }, 0.5, 300)).toBeCloseTo(2)
    expect(getPanZoomWheelZoom(2, { deltaY: -6.25, deltaMode: 1 }, 0.5, 300)).toBeCloseTo(3)
    expect(getPanZoomWheelZoom(2, { deltaY: -1, deltaMode: 2 }, 0.5, 100)).toBeCloseTo(3)
  })
})

describe('getPanZoomSizes', () => {
  it('follows the zoom upward and never back', () => {
    const image = { width: 800, height: 600 }
    const box = { width: 400, height: 300 }
    expect(getPanZoomSizes(image, box, 2)).toEqual({ width: 800, sizes: '800px' })
    expect(getPanZoomSizes(image, box, 1.5, 800)).toEqual({ width: 800, sizes: '800px' })
    expect(getPanZoomSizes({ sizes: '50vw' }, box, 2)).toEqual({ width: 0, sizes: '50vw' })
  })
})

describe('getPanZoomKeyAction', () => {
  it.each([
    { key: '+', action: { type: 'zoom', to: 'in' } },
    { key: '=', action: { type: 'zoom', to: 'in' } },
    { key: '-', action: { type: 'zoom', to: 'out' } },
    { key: '_', action: { type: 'zoom', to: 'out' } },
    { key: '0', action: { type: 'zoom', to: 'fit' } },
  ])('zooms with $key, zoomed or not', ({ key, action }) => {
    expect(getPanZoomKeyAction({ key, zoomed: false })).toEqual(action)
    expect(getPanZoomKeyAction({ key, zoomed: true })).toEqual(action)
  })

  it.each([
    { key: 'ArrowLeft', action: { type: 'pan', x: 0.1, y: 0 } },
    { key: 'ArrowRight', action: { type: 'pan', x: -0.1, y: 0 } },
    { key: 'ArrowUp', action: { type: 'pan', x: 0, y: 0.1 } },
    { key: 'ArrowDown', action: { type: 'pan', x: 0, y: -0.1 } },
    { key: 'Home', action: { type: 'pan-edge', edge: 'left' } },
    { key: 'End', action: { type: 'pan-edge', edge: 'right' } },
  ])('pans with $key only while zoomed', ({ key, action }) => {
    expect(getPanZoomKeyAction({ key, zoomed: true })).toEqual(action)
    expect(getPanZoomKeyAction({ key, zoomed: false })).toBe(null)
  })

  it('leaves a key with Ctrl, Cmd or Alt to the browser', () => {
    expect(getPanZoomKeyAction({ key: '+', zoomed: true, ctrlKey: true })).toBe(null)
    expect(getPanZoomKeyAction({ key: '0', zoomed: true, metaKey: true })).toBe(null)
    expect(getPanZoomKeyAction({ key: 'ArrowLeft', zoomed: true, altKey: true })).toBe(null)
    expect(getPanZoomKeyAction({ key: 'a', zoomed: true })).toBe(null)
  })
})
