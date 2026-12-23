import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ZOOMABLE_VIEW_LABELS,
  ZOOMABLE_VIEW_DEFAULTS,
  getZoomableViewLabels,
  getZoomableViewPanLabel,
  getZoomableViewStepZoom,
  getZoomableViewTouchAction,
  getZoomableViewZoomText,
} from '../src/zoomable-view'

const limits = { minZoom: 1, maxZoom: 4, zoomStep: 0.5 }

describe('ZOOMABLE_VIEW_DEFAULTS', () => {
  it('is fitted, and zooms with the wheel only with Ctrl', () => {
    expect(ZOOMABLE_VIEW_DEFAULTS).toEqual({
      zoom: 1,
      minZoom: 1,
      maxZoom: 4,
      zoomStep: 0.5,
      wheelZoom: 'ctrl',
      pinchZoom: true,
      doubleTapZoom: true,
      disabled: false,
    })
  })
})

describe('getZoomableViewStepZoom', () => {
  it('steps in and out inside the limits', () => {
    expect(getZoomableViewStepZoom(1, 1, limits)).toBe(1.5)
    expect(getZoomableViewStepZoom(3.8, 1, limits)).toBe(4)
    expect(getZoomableViewStepZoom(1.2, -1, limits)).toBe(1)
  })

  it('collects no rounding errors', () => {
    let zoom = 1
    for (let count = 0; count < 10; count += 1) {
      zoom = getZoomableViewStepZoom(zoom, 1, { ...limits, zoomStep: 0.1 })
    }
    expect(zoom).toBe(2)
  })
})

describe('getZoomableViewTouchAction', () => {
  const input = { zoomed: false, pinchZoom: true, doubleTapZoom: true, disabled: false }

  it.each([
    { name: 'leaves one finger to the page at fit', given: {}, expected: 'pan-x pan-y' },
    { name: 'takes every touch while zoomed', given: { zoomed: true }, expected: 'none' },
    {
      name: 'leaves the pinch to the page without pinchZoom',
      given: { pinchZoom: false },
      expected: 'manipulation',
    },
    {
      name: 'leaves the pinch to the page without pinchZoom while zoomed',
      given: { zoomed: true, pinchZoom: false },
      expected: 'pinch-zoom',
    },
    {
      name: 'takes nothing without either',
      given: { pinchZoom: false, doubleTapZoom: false },
      expected: undefined,
    },
    {
      name: 'takes nothing while disabled',
      given: { zoomed: true, disabled: true },
      expected: undefined,
    },
  ])('$name', ({ given, expected }) => {
    expect(getZoomableViewTouchAction({ ...input, ...given })).toBe(expected)
  })
})

describe('the texts', () => {
  it('writes the zoom as a percentage', () => {
    expect(getZoomableViewZoomText('{percent}%', 1.257)).toBe('126%')
    expect(getZoomableViewZoomText('%{percent}', 2)).toBe('%200')
  })

  it('keeps an empty label and ignores an undefined one', () => {
    const labels = getZoomableViewLabels({ zoomStatus: '', zoomIn: undefined })
    expect(labels.zoomStatus).toBe('')
    expect(labels.zoomIn).toBe(DEFAULT_ZOOMABLE_VIEW_LABELS.zoomIn)
  })

  it('names a Pan button by its direction', () => {
    const labels = getZoomableViewLabels({ panLeft: 'Sola' })
    expect(getZoomableViewPanLabel(labels, 'left')).toBe('Sola')
    expect(getZoomableViewPanLabel(labels, 'up')).toBe('Pan up')
  })
})
