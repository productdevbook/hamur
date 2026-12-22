import { describe, expect, it } from 'vitest'
import {
  STICKY_CSS,
  getStickyCover,
  getStickyExtent,
  getStickyReservedInset,
  getStickyScrollPadding,
  getStickyTotal,
  isStickyInView,
  isStickyOverflowing,
  isStickyStuck,
  isStickyTargetPassed,
} from '../src/sticky'

describe('getStickyExtent', () => {
  it.each([
    { name: 'the inset and the height', inset: 10, height: 40, expected: 50 },
    { name: 'the part a negative inset leaves', inset: -25, height: 40, expected: 15 },
    { name: 'nothing past the edge', inset: -60, height: 40, expected: 0 },
    { name: 'nothing without a height', inset: 10, height: 0, expected: 0 },
    { name: 'nothing for a layer that is not pinned', inset: -Infinity, height: 40, expected: 0 },
  ])('is $name', ({ inset, height, expected }) => {
    expect(getStickyExtent({ inset, height })).toBe(expected)
  })
})

describe('getStickyTotal', () => {
  it('is the largest extent, so an inset that holds another bar counts once', () => {
    expect(getStickyTotal([64, 104])).toBe(104)
    expect(getStickyTotal([104, 20])).toBe(104)
    expect(getStickyTotal([])).toBe(0)
  })
})

describe('getStickyCover', () => {
  const layer = { inset: 10, height: 40, start: 10, reduced: 0 }

  it('is the extent while the layer is at its place', () => {
    expect(getStickyCover(layer)).toBe(50)
  })

  it('is nothing before the layer reached its place', () => {
    expect(getStickyCover({ ...layer, start: 11 })).toBe(0)
  })

  it('shrinks while the containing block pushes the layer out', () => {
    expect(getStickyCover({ ...layer, start: -15 })).toBe(25)
    expect(getStickyCover({ ...layer, start: -90 })).toBe(0)
  })

  it('leaves out what its composer moved out of view', () => {
    expect(getStickyCover({ ...layer, reduced: 30 })).toBe(20)
    expect(getStickyCover({ ...layer, reduced: Infinity })).toBe(0)
  })
})

describe('getStickyReservedInset', () => {
  it('is the inset while every earlier layer is in view', () => {
    expect(getStickyReservedInset({ inset: 68, offset: 60, reserved: 60 })).toBe(68)
  })

  it('is the inset it had with them while one is hidden', () => {
    const full = { inset: 68, offset: 60 }
    expect(getStickyReservedInset({ inset: 8, offset: 0, reserved: 60, full })).toBe(68)
    expect(getStickyReservedInset({ inset: 8, offset: 0, reserved: 80, full })).toBe(88)
  })

  it('takes the inset to be on top of the offset when it never saw them', () => {
    expect(getStickyReservedInset({ inset: 8, offset: 0, reserved: 60 })).toBe(68)
    expect(getStickyReservedInset({ inset: -5, offset: 0, reserved: 60 })).toBe(-5)
  })
})

describe('isStickyStuck', () => {
  it('needs a shift away from its edge, down at the top and up at the bottom', () => {
    expect([0, 0.4, 1, -1].map((shift) => isStickyStuck('top', shift))).toEqual([
      false,
      false,
      true,
      false,
    ])
    expect([0, 1, -1].map((shift) => isStickyStuck('bottom', shift))).toEqual([false, false, true])
  })
})

describe('isStickyOverflowing', () => {
  it('compares the height with the space left', () => {
    expect(isStickyOverflowing(500, 500)).toBe(false)
    expect(isStickyOverflowing(501, 500)).toBe(true)
  })
})

describe('isStickyTargetPassed', () => {
  it('is passed once its end is behind what is covered at the top', () => {
    expect(isStickyTargetPassed(61, 60)).toBe(false)
    expect(isStickyTargetPassed(60, 60)).toBe(true)
    expect(isStickyTargetPassed(900, 60)).toBe(false)
  })
})

describe('isStickyInView', () => {
  const layer = { inset: 60, height: 40, start: 60, viewport: 600, before: 60, after: 50 }

  it('holds for a layer at its edge, taller than the scrollport too', () => {
    expect(isStickyInView(layer)).toBe(true)
    expect(isStickyInView({ ...layer, height: 900 })).toBe(true)
    expect(isStickyInView({ ...layer, inset: -10, start: -10 })).toBe(true)
  })

  it('holds elsewhere only between the other layers', () => {
    expect(isStickyInView({ ...layer, start: 300 })).toBe(true)
    expect(isStickyInView({ ...layer, start: 511 })).toBe(false)
    expect(isStickyInView({ ...layer, start: 30 })).toBe(false)
  })
})

describe('getStickyScrollPadding', () => {
  it('keeps at least the author’s padding, and gives way to the focus variable', () => {
    expect(getStickyScrollPadding('80px', 60)).toBe(
      'var(--sticky-focus-scroll-padding, max(80px, 60px))',
    )
    expect(getStickyScrollPadding('auto', 60)).toBe('var(--sticky-focus-scroll-padding, 60px)')
    expect(getStickyScrollPadding('', 60)).toBe('var(--sticky-focus-scroll-padding, 60px)')
  })
})

describe('STICKY_CSS', () => {
  it('drops the padding of a container only for the layers of its own depth', () => {
    expect(STICKY_CSS).toContain(
      '[data-sticky-scroller="1"]:has([data-sticky-layer="1"]:focus-within){--sticky-focus-scroll-padding:0px}',
    )
    expect(STICKY_CSS).toContain('[data-sticky-scroller]{--sticky-focus-scroll-padding:initial}')
  })

  it('drops it for focus in a portal, unless a jump took the mark off the container', () => {
    expect(STICKY_CSS).toContain(
      '[data-sticky-scroller]:not([data-sticky-scroller=""]):has([data-base-ui-portal]:focus-within){--sticky-focus-scroll-padding:0px}',
    )
  })
})
