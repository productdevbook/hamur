import { describe, expect, it } from 'vitest'
import {
  SECTION_NAV_ACTIVE_WARNING,
  SECTION_NAV_DEFAULTS,
  SECTION_NAV_HREF_WARNING,
  SECTION_NAV_LINK_NAME_WARNING,
  SECTION_NAV_ROOT_NAME_WARNING,
  getSectionNavEdges,
  getSectionNavIndicatorRenderState,
  getSectionNavLinkWarnings,
  getSectionNavScrollBehavior,
  getSectionNavWarnings,
} from '../src/section-nav'

describe('SECTION_NAV_DEFAULTS', () => {
  it('handles the keys and keeps the active link in view', () => {
    expect(SECTION_NAV_DEFAULTS).toEqual({ navigationKeys: true, scrollActiveIntoView: true })
  })
})

describe('getSectionNavIndicatorRenderState', () => {
  it('writes the geometry as --active-link-*', () => {
    const geometry = { left: 10, right: 20, top: 1, bottom: 2, width: 30, height: 40 }
    const { hidden, style } = getSectionNavIndicatorRenderState(geometry)
    expect(hidden).toBe(false)
    expect(style).toEqual({
      '--active-link-left': '10px',
      '--active-link-right': '20px',
      '--active-link-top': '1px',
      '--active-link-bottom': '2px',
      '--active-link-width': '30px',
      '--active-link-height': '40px',
    })
  })

  it('is hidden with no geometry', () => {
    const { hidden, style } = getSectionNavIndicatorRenderState(null)
    expect(hidden).toBe(true)
    expect(style).toBe(undefined)
  })
})

describe('getSectionNavEdges', () => {
  const sizes = { scrollWidth: 500, clientWidth: 200 }

  it.each([
    { name: 'the start', scrollLeft: 0, rtl: false, start: false, end: true },
    { name: 'the middle', scrollLeft: 100, rtl: false, start: true, end: true },
    { name: 'the end', scrollLeft: 300, rtl: false, start: true, end: false },
    { name: 'a sub-pixel start', scrollLeft: 0.6, rtl: false, start: false, end: true },
    { name: 'a sub-pixel end', scrollLeft: 299.4, rtl: false, start: true, end: false },
    { name: 'the start, right to left', scrollLeft: 0, rtl: true, start: false, end: true },
    { name: 'the middle, right to left', scrollLeft: -100, rtl: true, start: true, end: true },
    { name: 'the end, right to left', scrollLeft: -300, rtl: true, start: true, end: false },
  ])('tells the sides at $name', ({ scrollLeft, rtl, start, end }) => {
    expect(getSectionNavEdges({ ...sizes, scrollLeft, rtl })).toEqual({ start, end })
  })

  it('has none when everything fits', () => {
    const metrics = { scrollLeft: 0, scrollWidth: 200, clientWidth: 200, rtl: false }
    expect(getSectionNavEdges(metrics)).toEqual({ start: false, end: false })
  })
})

describe('getSectionNavScrollBehavior', () => {
  const still = { hadLink: true, changed: false, resized: false, inView: false }

  it.each([
    {
      name: 'the first active link',
      input: { hadLink: false, changed: true },
      expected: 'instant',
    },
    { name: 'another active link', input: { changed: true }, expected: 'auto' },
    { name: 'a resized row', input: { resized: true }, expected: 'instant' },
    { name: 'a label that moved a link in view', input: { inView: true }, expected: 'instant' },
    { name: 'a label that moved a link scrolled away', input: {}, expected: null },
  ])('answers $name with $expected', ({ input, expected }) => {
    expect(getSectionNavScrollBehavior({ ...still, ...input })).toBe(expected)
  })
})

describe('getSectionNavWarnings', () => {
  it('warns about two active links and a Root with no name', () => {
    expect(getSectionNavWarnings({ active: 1, named: true })).toEqual([])
    expect(getSectionNavWarnings({ active: 0, named: true })).toEqual([])
    expect(getSectionNavWarnings({ active: 2, named: true })).toEqual([SECTION_NAV_ACTIVE_WARNING])
    expect(getSectionNavWarnings({ active: 1, named: false })).toEqual([
      SECTION_NAV_ROOT_NAME_WARNING,
    ])
  })
})

describe('getSectionNavLinkWarnings', () => {
  it('warns about an anchor with no href and a link with no name', () => {
    expect(getSectionNavLinkWarnings({ anchor: true, href: true, named: true })).toEqual([])
    expect(getSectionNavLinkWarnings({ anchor: false, href: false, named: true })).toEqual([])
    expect(getSectionNavLinkWarnings({ anchor: true, href: false, named: true })).toEqual([
      SECTION_NAV_HREF_WARNING,
    ])
    expect(getSectionNavLinkWarnings({ anchor: true, href: true, named: false })).toEqual([
      SECTION_NAV_LINK_NAME_WARNING,
    ])
  })
})
