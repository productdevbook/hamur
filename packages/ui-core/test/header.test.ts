import { describe, expect, it } from 'vitest'
import {
  HEADER_BANNERS_WARNING,
  HEADER_CSS,
  HEADER_MISPLACED_WARNING,
  HEADER_STATIC_FIXED_WARNING,
  HEADER_STATIC_ORDER_WARNING,
  getHeaderLayout,
  getHeaderPolicies,
  getHeaderWarnings,
  isHeaderRowCompact,
} from '../src/header'
import type { HeaderFacts, HeaderRowSize, HeaderScrollPolicy } from '../src/header'
import { STICKY_CSS } from '../src/sticky'

const row = (policy: HeaderScrollPolicy, height: number, current = height): HeaderRowSize => ({
  policy,
  height,
  current,
})
const shifts = (...rows: HeaderRowSize[]) => getHeaderLayout(rows, true).shifts

describe('getHeaderPolicies', () => {
  it('keeps the leading static Rows of a sticky Root, and makes later ones stay', () => {
    expect(getHeaderPolicies(['static', 'static', 'hide', 'static'], 'sticky')).toEqual([
      'static',
      'static',
      'hide',
      'sticky',
    ])
    expect(getHeaderPolicies(['static', 'static'], 'sticky')).toEqual(['static', 'static'])
    expect(getHeaderPolicies([], 'sticky')).toEqual([])
  })

  it('has no static Row under a fixed Root', () => {
    expect(getHeaderPolicies(['static', 'hide', 'compact'], 'fixed')).toEqual([
      'sticky',
      'hide',
      'compact',
    ])
  })

  it('does nothing under a Root that is not pinned', () => {
    expect(getHeaderPolicies(['static', 'hide', 'compact'], null)).toEqual([
      'sticky',
      'sticky',
      'sticky',
    ])
  })
})

describe('getHeaderLayout', () => {
  it('sums the static Rows apart from the others', () => {
    const layout = getHeaderLayout([row('static', 32), row('sticky', 64), row('hide', 40)], false)
    expect(layout).toEqual({
      staticHeight: 32,
      size: 104,
      difference: 0,
      hiddenHeight: 0,
      shifts: [0, 0, 0],
    })
  })

  it('moves each Row up by the hidden heights of it and the earlier ones', () => {
    expect(shifts(row('hide', 40), row('sticky', 64))).toEqual([40, 40])
    expect(shifts(row('sticky', 64), row('hide', 40))).toEqual([0, 40])
    expect(shifts(row('hide', 40), row('sticky', 64), row('hide', 30))).toEqual([40, 40, 70])
    expect(shifts(row('static', 32), row('hide', 40), row('compact', 80, 50))).toEqual([0, 40, 40])
  })

  it('reports the hidden height and what compact Rows are smaller by', () => {
    const layout = getHeaderLayout([row('compact', 80, 50), row('hide', 40)], true)
    expect(layout).toMatchObject({ size: 120, difference: 30, hiddenHeight: 40 })
    expect(getHeaderLayout([row('compact', 50, 80)], false).difference).toBe(0)
  })
})

describe('isHeaderRowCompact', () => {
  it('compacts past the height of the Row, and expands only where the Root pins', () => {
    expect(isHeaderRowCompact(false, 80, 80)).toBe(false)
    expect(isHeaderRowCompact(false, 81, 80)).toBe(true)
    expect(isHeaderRowCompact(true, 80, 80)).toBe(true)
    expect(isHeaderRowCompact(true, 1, 80)).toBe(true)
    expect(isHeaderRowCompact(true, 0, 80)).toBe(false)
    expect(isHeaderRowCompact(true, -30, 80)).toBe(false)
  })

  it('is not compact at the start with an empty Row', () => {
    expect(isHeaderRowCompact(false, 0, 0)).toBe(false)
  })
})

describe('getHeaderWarnings', () => {
  const facts: HeaderFacts = {
    policies: ['static', 'sticky', 'hide'],
    position: 'sticky',
    misplaced: false,
    banners: 1,
  }

  it('has none for a Header that works', () => {
    expect(getHeaderWarnings(facts)).toEqual([])
  })

  it.each([
    { name: 'inside main', change: { misplaced: true }, message: HEADER_MISPLACED_WARNING },
    { name: 'a second banner', change: { banners: 2 }, message: HEADER_BANNERS_WARNING },
    {
      name: 'a static Row after one that stays',
      change: { policies: ['sticky', 'static', 'static'] as const },
      message: HEADER_STATIC_ORDER_WARNING,
    },
    {
      name: 'a static Row under a fixed Root',
      change: { position: 'fixed' as const },
      message: HEADER_STATIC_FIXED_WARNING,
    },
  ])('warns about $name', ({ change, message }) => {
    expect(getHeaderWarnings({ ...facts, ...change })).toEqual([message])
  })
})

describe('HEADER_CSS', () => {
  it('holds the rules of Sticky, and puts the Rows back while focus is in the header', () => {
    expect(HEADER_CSS.startsWith(STICKY_CSS)).toBe(true)
    expect(HEADER_CSS).toContain(
      '[data-slot="header"]:focus-within:not(:active) [data-scroll-policy][data-shifted]{translate:none!important;transition:none!important}',
    )
  })

  it('keeps the static Rows in view while focus is in one of them', () => {
    expect(HEADER_CSS).toContain(
      '[data-slot="header"]:not(:active):has([data-scroll-policy="static"]:focus-within){--header-static-height:0px!important}',
    )
  })
})
