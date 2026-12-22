import { describe, expect, it } from 'vitest'
import {
  BOTTOM_NAVIGATION_ACTIVE_WARNING,
  BOTTOM_NAVIGATION_DEFAULTS,
  BOTTOM_NAVIGATION_HREF_WARNING,
  BOTTOM_NAVIGATION_ITEMS_WARNING,
  BOTTOM_NAVIGATION_NAME_WARNING,
  createBottomNavigationScrollState,
  expandBottomNavigationScroll,
  getBottomNavigationKeyTarget,
  getBottomNavigationLinkWarnings,
  getBottomNavigationWarnings,
  isBottomNavigationKeyboardOpen,
  reduceBottomNavigationScroll,
} from '../src/bottom-navigation'
import type {
  BottomNavigationCollapseOnScroll,
  BottomNavigationKeyboardInput,
  BottomNavigationScrollState,
} from '../src/bottom-navigation'

const BAR = 64
const MAX = 2000

const input = (scrollTop: number) => ({
  collapseOnScroll: 'down' as const,
  scrollTop,
  maxScroll: MAX,
  barHeight: BAR,
})

const within = (maxScroll: number, scrollTop: number) => ({ ...input(scrollTop), maxScroll })

/** Collapsed after one scroll down to `top` from the top, with a 200px bar. */
const tall = (top: number) =>
  reduceBottomNavigationScroll(createBottomNavigationScrollState({ ...input(0), barHeight: 200 }), {
    ...input(top),
    barHeight: 200,
  }).collapsed

const at = (given: Partial<BottomNavigationKeyboardInput>) =>
  isBottomNavigationKeyboardOpen({
    editable: true,
    layoutHeight: 800,
    largestLayoutHeight: 800,
    visualHeight: 800,
    scale: 1,
    keyboardHeight: 0,
    ...given,
  })

/** Scrolls through `tops` in order and returns the state after each. */
function scroll(mode: BottomNavigationCollapseOnScroll, start: number, tops: number[]) {
  const reading = (scrollTop: number) => ({ ...input(scrollTop), collapseOnScroll: mode })
  let state: BottomNavigationScrollState = createBottomNavigationScrollState(reading(start))
  return tops.map((top) => (state = reduceBottomNavigationScroll(state, reading(top))))
}
const collapsedAfter = (mode: BottomNavigationCollapseOnScroll, start: number, tops: number[]) =>
  scroll(mode, start, tops).map((state) => state.collapsed)

describe('BOTTOM_NAVIGATION_DEFAULTS', () => {
  it('never collapses, listens on the document and handles the arrow keys', () => {
    expect(BOTTOM_NAVIGATION_DEFAULTS).toEqual({
      collapseOnScroll: 'never',
      navigationKeys: true,
    })
  })
})

describe('reduceBottomNavigationScroll', () => {
  it('collapses once the content scrolled down by more than the height, past the height', () => {
    expect(collapsedAfter('down', 0, [40, BAR, BAR + 1, 300])).toEqual([false, false, true, true])
  })

  it('needs more than the height since the last change of direction', () => {
    expect(collapsedAfter('down', 400, [380, 420, 444, 445])).toEqual([false, false, false, true])
  })

  it('collapses nothing within the height of the start', () => {
    expect(tall(150)).toBe(false)
    expect(tall(201)).toBe(true)
  })

  it('expands on a scroll back past the threshold', () => {
    expect(collapsedAfter('down', 0, [300, 295, 291, 289])).toEqual([true, true, true, false])
  })

  it('expands at the start and at the other end', () => {
    expect(collapsedAfter('down', 0, [300, 0])).toEqual([true, false])
    expect(collapsedAfter('down', 0, [300, MAX])).toEqual([true, false])
  })

  it('reads the overscroll past either edge as the edge', () => {
    expect(collapsedAfter('down', 0, [300, -40])).toEqual([true, false])
    expect(collapsedAfter('down', 0, [300, MAX + 40])).toEqual([true, false])
  })

  it('collapses on a scroll up from the end with "up"', () => {
    expect(collapsedAfter('up', MAX, [MAX - 40, MAX - 300])).toEqual([false, true])
    expect(collapsedAfter('up', MAX, [MAX - 300, MAX - 289])).toEqual([true, false])
    expect(collapsedAfter('up', MAX, [MAX - 300, MAX])).toEqual([true, false])
    expect(collapsedAfter('up', MAX, [MAX - 300, 0])).toEqual([true, false])
  })

  it('never collapses a scroll down with "up"', () => {
    expect(collapsedAfter('up', 0, [300, 600, 900])).toEqual([false, false, false])
  })

  it('stays expanded with "never"', () => {
    expect(collapsedAfter('never', 0, [300, 600, 1200])).toEqual([false, false, false])
  })

  it('keeps the state for a reading at the same position', () => {
    const [first, second] = scroll('down', 0, [300, 300])
    expect(second).toBe(first)
  })

  it.each([
    { name: 'down, with rows measured below', mode: 'down', top: (away: number) => away },
    {
      name: 'up, with rows measured above',
      mode: 'up',
      top: (away: number, max: number) => max - away,
    },
  ] as const)('follows a scroll $name on every reading', ({ mode, top }) => {
    const reading = (away: number, max: number) => ({
      ...within(max, top(away, max)),
      collapseOnScroll: mode,
    })
    let max = MAX
    let state = createBottomNavigationScrollState(reading(0, max))
    const collapsed = (distances: number[]) =>
      distances.map((away) => {
        max += 45
        return (state = reduceBottomNavigationScroll(state, reading(away, max))).collapsed
      })
    expect(collapsed([30, BAR, BAR + 1, 300])).toEqual([false, false, true, true])
    expect(collapsed([295, 290, 285])).toEqual([true, true, false])
  })

  it('keeps the state for a changed scroll height alone, and expands when it ends there', () => {
    const [near, past] = scroll('down', 0, [60, 201 + BAR])
    expect(reduceBottomNavigationScroll(near, within(MAX + 500, 60)).collapsed).toBe(false)
    expect(reduceBottomNavigationScroll(past, within(MAX + 500, 201 + BAR)).collapsed).toBe(true)
    expect(reduceBottomNavigationScroll(past, within(100, 100)).collapsed).toBe(false)
  })

  it('stays expanded when a message arrives below a reader of older ones, with "up"', () => {
    const reading = (max: number, away: number) => ({
      ...within(max, max - away),
      collapseOnScroll: 'up' as const,
    })
    const state = createBottomNavigationScrollState(reading(MAX, 300))
    const grown = reduceBottomNavigationScroll(state, reading(MAX + 200, 500))
    expect(grown.collapsed).toBe(false)
    expect(reduceBottomNavigationScroll(grown, reading(MAX + 200, 501 + BAR)).collapsed).toBe(true)
  })

  it('needs the height again after an expansion from outside', () => {
    const [collapsed] = scroll('down', 0, [300])
    const expanded = expandBottomNavigationScroll(collapsed)
    expect(expanded.collapsed).toBe(false)
    const near = reduceBottomNavigationScroll(expanded, input(340))
    expect(near.collapsed).toBe(false)
    expect(reduceBottomNavigationScroll(near, input(365)).collapsed).toBe(true)
  })
})

describe('isBottomNavigationKeyboardOpen', () => {
  it('is open when the visual viewport shrinks under an editable element', () => {
    expect(at({ visualHeight: 450 })).toBe(true)
    expect(at({ visualHeight: 760 })).toBe(false)
  })

  it('is open when the layout viewport shrinks at the same width', () => {
    expect(at({ layoutHeight: 450, visualHeight: 450 })).toBe(true)
  })

  it('is closed after a rotation with no keyboard', () => {
    expect(at({ layoutHeight: 390, largestLayoutHeight: 390, visualHeight: 390 })).toBe(false)
  })

  it('is open when the VirtualKeyboard API reports a rect', () => {
    expect(at({ keyboardHeight: 300 })).toBe(true)
  })

  it('ignores the viewport while pinch-zoomed', () => {
    expect(at({ scale: 2, visualHeight: 400 })).toBe(null)
  })

  it('is closed without an editable element, whatever the viewport', () => {
    expect(at({ editable: false, visualHeight: 400, keyboardHeight: 300 })).toBe(false)
  })

  it('reads no visual viewport where there is none', () => {
    expect(at({ visualHeight: null })).toBe(false)
  })
})

describe('getBottomNavigationKeyTarget', () => {
  it.each([
    { key: 'ArrowRight', rtl: false, index: 1, expected: 2 },
    { key: 'ArrowLeft', rtl: false, index: 1, expected: 0 },
    { key: 'ArrowRight', rtl: true, index: 1, expected: 0 },
    { key: 'ArrowLeft', rtl: true, index: 1, expected: 2 },
    { key: 'Home', rtl: false, index: 2, expected: 0 },
    { key: 'End', rtl: false, index: 0, expected: 3 },
  ])('moves $key from $index to $expected (rtl $rtl)', ({ key, rtl, index, expected }) => {
    expect(getBottomNavigationKeyTarget(key, index, 4, rtl)).toBe(expected)
  })

  it('does not wrap at either end', () => {
    expect(getBottomNavigationKeyTarget('ArrowRight', 3, 4, false)).toBe(null)
    expect(getBottomNavigationKeyTarget('ArrowLeft', 0, 4, false)).toBe(null)
    expect(getBottomNavigationKeyTarget('ArrowLeft', 3, 4, true)).toBe(null)
    expect(getBottomNavigationKeyTarget('Home', 0, 4, false)).toBe(null)
  })

  it('handles no other key, and nothing while focus is on no Item', () => {
    expect(getBottomNavigationKeyTarget('ArrowDown', 1, 4, false)).toBe(null)
    expect(getBottomNavigationKeyTarget('Home', -1, 4, false)).toBe(null)
  })
})

describe('the warnings', () => {
  it('warns for a second active Link and a sixth Item', () => {
    expect(getBottomNavigationWarnings({ items: 5, active: 1 })).toEqual([])
    expect(getBottomNavigationWarnings({ items: 5, active: 2 })).toEqual([
      BOTTOM_NAVIGATION_ACTIVE_WARNING,
    ])
    expect(getBottomNavigationWarnings({ items: 6, active: 0 })).toEqual([
      BOTTOM_NAVIGATION_ITEMS_WARNING,
    ])
  })

  it('warns for an `a` without `href` and a Link with no name', () => {
    expect(getBottomNavigationLinkWarnings({ anchor: true, href: true, named: true })).toEqual([])
    expect(getBottomNavigationLinkWarnings({ anchor: false, href: false, named: true })).toEqual([])
    expect(getBottomNavigationLinkWarnings({ anchor: true, href: false, named: false })).toEqual([
      BOTTOM_NAVIGATION_HREF_WARNING,
      BOTTOM_NAVIGATION_NAME_WARNING,
    ])
  })
})
