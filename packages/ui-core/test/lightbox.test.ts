import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LIGHTBOX_LABELS,
  clampLightboxValue,
  clampLightboxZoom,
  getLightboxControlState,
  getLightboxDirection,
  getLightboxDismissProgress,
  getLightboxDoubleTapZoom,
  getLightboxKeyAction,
  getLightboxLabels,
  getLightboxOrigin,
  getLightboxPositionText,
  getLightboxSizes,
  getLightboxSlideOffset,
  getLightboxStatusText,
  getLightboxSwipeRelease,
  getLightboxWindow,
  getLightboxZoomText,
  hasLightboxMissingAlt,
  shouldLightboxSwipeClose,
} from '../src/lightbox'
import { clampPan, getFittedBox, getFittedScale, getZoomedPan } from '../src/pan-zoom'

describe('getLightboxWindow', () => {
  it.each([
    { name: 'the middle', value: 5, count: 10, preload: 2, loop: false, expected: [3, 4, 5, 6, 7] },
    { name: 'the first without loop', value: 0, count: 10, preload: 2, loop: false, expected: [0, 1, 2] },
    { name: 'the last without loop', value: 9, count: 10, preload: 2, loop: false, expected: [7, 8, 9] },
    { name: 'the first with loop', value: 0, count: 10, preload: 2, loop: true, expected: [8, 9, 0, 1, 2] },
    { name: 'preload 0', value: 4, count: 10, preload: 0, loop: true, expected: [4] },
    { name: 'fewer items than the window', value: 1, count: 3, preload: 2, loop: true, expected: [0, 1, 2] },
    { name: 'no items', value: 0, count: 0, preload: 2, loop: false, expected: [] },
    { name: 'a value past the end', value: 40, count: 4, preload: 1, loop: false, expected: [2, 3] },
  ])('renders the items around $name', ({ value, count, preload, loop, expected }) => {
    expect(getLightboxWindow(value, count, preload, loop)).toEqual(expected)
  })
})

describe('getLightboxSlideOffset', () => {
  it('is the signed distance without loop', () => {
    expect(getLightboxSlideOffset(0, 9, 10, false)).toBe(-9)
  })

  it('goes the shorter way round with loop', () => {
    expect(getLightboxSlideOffset(0, 9, 10, true)).toBe(1)
    expect(getLightboxSlideOffset(9, 0, 10, true)).toBe(-1)
  })
})

describe('getLightboxControlState', () => {
  it('disables Previous on the first item and Next on the last without loop', () => {
    expect(getLightboxControlState('previous', 0, 5, false)).toEqual({ disabled: true, value: 0 })
    expect(getLightboxControlState('next', 4, 5, false)).toEqual({ disabled: true, value: 4 })
    expect(getLightboxControlState('next', 1, 5, false)).toEqual({ disabled: false, value: 2 })
  })

  it('wraps at the ends with loop', () => {
    expect(getLightboxControlState('previous', 0, 5, true)).toEqual({ disabled: false, value: 4 })
    expect(getLightboxControlState('next', 4, 5, true)).toEqual({ disabled: false, value: 0 })
  })

  it('disables both with one item, loop or not', () => {
    expect(getLightboxControlState('next', 0, 1, true).disabled).toBe(true)
    expect(getLightboxControlState('previous', 0, 1, true).disabled).toBe(true)
  })
})

describe('getLightboxDirection', () => {
  it('reads the direction from the offset, wrapping with loop', () => {
    expect(getLightboxDirection(2, 3, 5, false)).toBe('next')
    expect(getLightboxDirection(3, 2, 5, false)).toBe('previous')
    expect(getLightboxDirection(4, 0, 5, true)).toBe('next')
    expect(getLightboxDirection(4, 0, 5, false)).toBe('previous')
  })
})

describe('clampLightboxValue', () => {
  it('keeps the value inside the items', () => {
    expect(clampLightboxValue(7, 3)).toBe(2)
    expect(clampLightboxValue(-1, 3)).toBe(0)
    expect(clampLightboxValue(1, 0)).toBe(0)
  })
})

describe('getLightboxKeyAction', () => {
  const base = { zoomed: false, orientation: 'horizontal' as const, rtl: false, ignored: false }

  it.each([
    { key: 'ArrowLeft', expected: { type: 'navigate', to: 'previous' } },
    { key: 'ArrowRight', expected: { type: 'navigate', to: 'next' } },
    { key: 'Home', expected: { type: 'navigate', to: 'first' } },
    { key: 'End', expected: { type: 'navigate', to: 'last' } },
    { key: 'ArrowUp', expected: { type: 'none' } },
    { key: '+', expected: { type: 'zoom', to: 'in' } },
    { key: '=', expected: { type: 'zoom', to: 'in' } },
    { key: '-', expected: { type: 'none' } },
    { key: '0', expected: { type: 'none' } },
  ])('at fit, $key', ({ key, expected }) => {
    expect(getLightboxKeyAction({ ...base, key })).toEqual(expected)
  })

  it.each([
    { key: 'ArrowLeft', expected: { type: 'pan', x: 0.1, y: 0 } },
    { key: 'ArrowDown', expected: { type: 'pan', x: 0, y: -0.1 } },
    { key: 'Home', expected: { type: 'pan-edge', edge: 'left' } },
    { key: 'End', expected: { type: 'pan-edge', edge: 'right' } },
    { key: '-', expected: { type: 'zoom', to: 'out' } },
    { key: '_', expected: { type: 'zoom', to: 'out' } },
    { key: '0', expected: { type: 'zoom', to: 'fit' } },
  ])('zoomed, $key', ({ key, expected }) => {
    expect(getLightboxKeyAction({ ...base, zoomed: true, key })).toEqual(expected)
  })

  it('mirrors Left and Right in RTL', () => {
    expect(getLightboxKeyAction({ ...base, rtl: true, key: 'ArrowLeft' })).toEqual({
      type: 'navigate',
      to: 'next',
    })
  })

  it('uses Up and Down when vertical', () => {
    expect(getLightboxKeyAction({ ...base, orientation: 'vertical', key: 'ArrowDown' })).toEqual({
      type: 'navigate',
      to: 'next',
    })
    expect(
      getLightboxKeyAction({ ...base, orientation: 'vertical', key: 'ArrowRight' }).type,
    ).toBe('none')
  })

  it('leaves a key with a modifier other than Shift, or one its target uses', () => {
    expect(getLightboxKeyAction({ ...base, key: 'ArrowLeft', altKey: true }).type).toBe('none')
    expect(getLightboxKeyAction({ ...base, key: 'ArrowLeft', metaKey: true }).type).toBe('none')
    expect(getLightboxKeyAction({ ...base, key: '+', shiftKey: true }).type).toBe('zoom')
    expect(getLightboxKeyAction({ ...base, key: 'ArrowLeft', ignored: true }).type).toBe('none')
  })
})

describe('getLightboxSizes', () => {
  it('writes the fitted width of a portrait image in a landscape viewport', () => {
    expect(
      getLightboxSizes({ width: 1000, height: 2000 }, { width: 1600, height: 900 }, 1),
    ).toEqual({ width: 450, sizes: '450px' })
  })

  it('grows with the zoom and never shrinks', () => {
    const item = { width: 1000, height: 2000 }
    const zoomed = getLightboxSizes(item, { width: 1600, height: 900 }, 2)
    expect(zoomed.sizes).toBe('900px')
    expect(getLightboxSizes(item, { width: 1600, height: 900 }, 1, zoomed.width).sizes).toBe(
      '900px',
    )
  })

  it("keeps the item's sizes without its width and height", () => {
    expect(getLightboxSizes({ sizes: '100vw' }, { width: 800, height: 600 }, 1)).toEqual({
      width: 0,
      sizes: '100vw',
    })
  })
})

describe('getLightboxOrigin', () => {
  const element = { x: 0, y: 0, width: 1000, height: 800 }

  it('scales a contain fitted image onto a cover thumbnail and clips it', () => {
    const origin = getLightboxOrigin(
      { x: 100, y: 100, width: 100, height: 100 },
      element,
      { width: 1000, height: 500 },
      'cover',
    )
    expect(origin).toEqual({
      transform: 'translate(-350px, -250px) scale(0.2)',
      clip: 'inset(150px 250px)',
    })
  })

  it('has no origin without a size', () => {
    expect(getLightboxOrigin({ x: 0, y: 0, width: 0, height: 0 }, element, { width: 1, height: 1 }, 'cover')).toBeNull()
  })
})

describe('texts', () => {
  it('names the status with the image and its position', () => {
    const labels = getLightboxLabels(undefined)
    expect(getLightboxStatusText(labels, 2, 12, { alt: 'A lake' })).toBe('Image 3 of 12: A lake')
    expect(getLightboxStatusText(labels, 2, 12, { alt: '' })).toBe('Image 3 of 12')
  })

  it('formats the position and the zoom', () => {
    expect(getLightboxPositionText(DEFAULT_LIGHTBOX_LABELS.value, 0, 4)).toBe('1 of 4')
    expect(getLightboxZoomText(DEFAULT_LIGHTBOX_LABELS, 2)).toBe('200%')
  })

  it('applies the overrides and ignores undefined ones', () => {
    const labels = getLightboxLabels({ next: 'Suivante', previous: undefined })
    expect(labels.next).toBe('Suivante')
    expect(labels.previous).toBe('Previous image')
  })

  it('finds an item without alt', () => {
    expect(hasLightboxMissingAlt([{ src: 'a', alt: '' }])).toBe(false)
    expect(hasLightboxMissingAlt([{ src: 'a' } as never])).toBe(true)
  })
})

describe('zoom', () => {
  it('clamps the zoom', () => {
    expect(clampLightboxZoom(9, 1, 4)).toBe(4)
    expect(clampLightboxZoom(0.3, 1, 4)).toBe(1)
    expect(clampLightboxZoom(Number.NaN, 1, 4)).toBe(1)
  })

  it("goes to the image's own pixels on double tap, at least 2", () => {
    expect(getLightboxDoubleTapZoom(3000, 1000, 4)).toBe(3)
    expect(getLightboxDoubleTapZoom(1200, 1000, 4)).toBe(2)
    expect(getLightboxDoubleTapZoom(9000, 1000, 4)).toBe(4)
  })
})

describe('swipes', () => {
  it('changes the item past the threshold', () => {
    expect(getLightboxSwipeRelease(-60, 0)).toBe(1)
    expect(getLightboxSwipeRelease(60, 0)).toBe(-1)
    expect(getLightboxSwipeRelease(20, 0)).toBe(0)
  })

  it('changes the item on a fast short flick and not when released backwards', () => {
    expect(getLightboxSwipeRelease(-15, -1)).toBe(1)
    expect(getLightboxSwipeRelease(-60, 1)).toBe(0)
  })

  it('closes on a swipe down past the threshold or fast', () => {
    expect(shouldLightboxSwipeClose(50, 0)).toBe(true)
    expect(shouldLightboxSwipeClose(10, 0.8)).toBe(true)
    expect(shouldLightboxSwipeClose(50, -0.8)).toBe(false)
    expect(shouldLightboxSwipeClose(-50, 0)).toBe(false)
    expect(getLightboxDismissProgress(100, 800)).toBe(0.5)
  })
})

describe('pan-zoom', () => {
  const box = { width: 400, height: 200, left: 0, top: 0 }
  const size = { width: 800, height: 800 }

  it('fits the image inside the box', () => {
    expect(getFittedScale(box, size)).toBe(0.25)
    expect(getFittedBox(box, size)).toEqual({ x: 100, y: 0, width: 200, height: 200, scale: 0.25 })
  })

  it('centres at fit and keeps a zoomed image covering what it covered', () => {
    expect(clampPan({ x: 50, y: 50 }, box, size, 1)).toEqual({ x: 0, y: 0 })
    expect(clampPan({ x: 500, y: 500 }, box, size, 2)).toEqual({ x: 200, y: 100 })
    expect(clampPan({ x: 500, y: 500 }, box, size, 3)).toEqual({ x: 300, y: 200 })
  })

  it('keeps a zoomed image over the whole box, or centred on an axis it does not fill, when covering', () => {
    expect(clampPan({ x: 500, y: 500 }, box, size, 2, true)).toEqual({ x: 0, y: 100 })
    expect(clampPan({ x: -500, y: 500 }, box, size, 3, true)).toEqual({ x: -100, y: 200 })
  })

  it('keeps the point under the pointer while zooming about it', () => {
    const scale = 0.25
    const origin = { x: 100, y: 0 }
    const pan = getZoomedPan({ box, size, origin, scale, nextZoom: 2, point: { x: 150, y: 50 } })
    expect(pan).toEqual({ x: 50, y: 50 })
  })
})
