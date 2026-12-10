import { describe, expect, it } from 'vitest'
import {
  DEFAULT_INFINITE_SCROLL_LABELS,
  getInfiniteScrollAnnouncement,
  getInfiniteScrollArticleAriaProps,
  getInfiniteScrollEdgeDistance,
  getInfiniteScrollFeedAriaProps,
  getInfiniteScrollKeyAction,
  getInfiniteScrollRootMargin,
  getInfiniteScrollSetSize,
  getInfiniteScrollSideStatus,
  isInfiniteScrollFocusEdge,
  shouldInfiniteScrollLoad,
} from '../src/infinite-scroll'
import type { InfiniteScrollKeySide, InfiniteScrollLoadReason } from '../src/infinite-scroll'

const idle: InfiniteScrollKeySide = { status: 'idle', automatic: true, hasTrigger: true }
const keys = (
  key: string,
  options: {
    index?: number
    count?: number
    modifiers?: Partial<Record<'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey', boolean>>
    start?: Partial<InfiniteScrollKeySide>
    end?: Partial<InfiniteScrollKeySide>
  } = {},
) =>
  getInfiniteScrollKeyAction({
    key,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    ...options.modifiers,
    index: options.index ?? 4,
    count: options.count ?? 10,
    sides: { start: { ...idle, ...options.start }, end: { ...idle, ...options.end } },
  })

describe('getInfiniteScrollSideStatus', () => {
  it.each([
    {
      name: 'loading over error and ended',
      side: { hasMore: false, loading: true, error: true },
      expected: 'loading',
    },
    {
      name: 'error over ended',
      side: { hasMore: false, loading: false, error: true },
      expected: 'error',
    },
    {
      name: 'ended without more',
      side: { hasMore: false, loading: false, error: false },
      expected: 'ended',
    },
    {
      name: 'idle with more',
      side: { hasMore: true, loading: false, error: false },
      expected: 'idle',
    },
  ])('is $expected: $name', ({ side, expected }) => {
    expect(getInfiniteScrollSideStatus(side)).toBe(expected)
  })
})

describe('shouldInfiniteScrollLoad', () => {
  const base = { status: 'idle', mode: 'auto', paused: false, disabled: false } as const
  const automatic: InfiniteScrollLoadReason[] = ['scroll', 'focus-in', 'keyboard']
  const pressed: InfiniteScrollLoadReason[] = ['trigger-press', 'imperative-action']

  it.each([...automatic, ...pressed].map((reason) => ({ reason })))(
    'loads an idle side in auto mode for $reason',
    ({ reason }) => {
      expect(shouldInfiniteScrollLoad({ ...base, reason })).toBe(true)
    },
  )

  it.each(automatic.map((reason) => ({ reason })))(
    'does not load for $reason in manual mode, when paused or in error',
    ({ reason }) => {
      expect(shouldInfiniteScrollLoad({ ...base, mode: 'manual', reason })).toBe(false)
      expect(shouldInfiniteScrollLoad({ ...base, paused: true, reason })).toBe(false)
      expect(shouldInfiniteScrollLoad({ ...base, status: 'error', reason })).toBe(false)
    },
  )

  it.each(pressed.map((reason) => ({ reason })))(
    'loads for $reason in manual mode and paused, and retries an error',
    ({ reason }) => {
      expect(shouldInfiniteScrollLoad({ ...base, mode: 'manual', paused: true, reason })).toBe(true)
      expect(shouldInfiniteScrollLoad({ ...base, status: 'error', reason })).toBe(true)
    },
  )

  it.each([...automatic, ...pressed].map((reason) => ({ reason })))(
    'never loads for $reason while loading, ended or disabled',
    ({ reason }) => {
      expect(shouldInfiniteScrollLoad({ ...base, status: 'loading', reason })).toBe(false)
      expect(shouldInfiniteScrollLoad({ ...base, status: 'ended', reason })).toBe(false)
      expect(shouldInfiniteScrollLoad({ ...base, disabled: true, reason })).toBe(false)
    },
  )
})

describe('getInfiniteScrollKeyAction', () => {
  it('moves to the next and previous Article with Page Down and Page Up', () => {
    expect(keys('PageDown')).toEqual({ type: 'focus', index: 5 })
    expect(keys('PageUp')).toEqual({ type: 'focus', index: 3 })
  })

  it('loads an idle automatic side at the edge', () => {
    expect(keys('PageDown', { index: 9 })).toEqual({ type: 'load', side: 'end' })
    expect(keys('PageUp', { index: 0 })).toEqual({ type: 'load', side: 'start' })
  })

  it('focuses the Trigger of a manual or paused side at the edge, and of a failed one', () => {
    expect(keys('PageDown', { index: 9, end: { automatic: false } })).toEqual({
      type: 'trigger',
      side: 'end',
    })
    expect(keys('PageUp', { index: 0, start: { status: 'error' } })).toEqual({
      type: 'trigger',
      side: 'start',
    })
  })

  it('does not handle the edge of a manual side without a Trigger', () => {
    expect(keys('PageDown', { index: 9, end: { automatic: false, hasTrigger: false } })).toBe(null)
  })

  it('keeps focus at the edge of a loading side and leaves an ended edge to the browser', () => {
    expect(keys('PageDown', { index: 9, end: { status: 'loading' } })).toEqual({ type: 'stay' })
    expect(keys('PageDown', { index: 9, end: { status: 'ended' } })).toBe(null)
    expect(keys('PageUp', { index: 0, start: { status: 'ended' } })).toBe(null)
  })

  it('leaves the feed with Control + End and Control + Home', () => {
    expect(keys('End', { modifiers: { ctrlKey: true } })).toEqual({ type: 'after' })
    expect(keys('Home', { modifiers: { ctrlKey: true } })).toEqual({ type: 'before' })
  })

  it.each([
    { name: 'Alt', modifiers: { altKey: true } },
    { name: 'Meta', modifiers: { metaKey: true } },
    { name: 'Shift', modifiers: { shiftKey: true } },
    { name: 'Control', modifiers: { ctrlKey: true } },
  ])('ignores Page Down with $name', ({ modifiers }) => {
    expect(keys('PageDown', { modifiers })).toBe(null)
  })

  it.each([{ key: 'End' }, { key: 'Home' }, { key: 'ArrowDown' }, { key: 'Tab' }, { key: 'a' }])(
    'ignores $key without Control',
    ({ key }) => {
      expect(keys(key)).toBe(null)
    },
  )

  it('ignores Control + End with Shift', () => {
    expect(keys('End', { modifiers: { ctrlKey: true, shiftKey: true } })).toBe(null)
  })
})

describe('isInfiniteScrollFocusEdge', () => {
  it('is the last three for the end and the first three for the start', () => {
    expect([6, 7, 8, 9].map((index) => isInfiniteScrollFocusEdge(index, 10, 'end'))).toEqual([
      false,
      true,
      true,
      true,
    ])
    expect([0, 2, 3].map((index) => isInfiniteScrollFocusEdge(index, 10, 'start'))).toEqual([
      true,
      true,
      false,
    ])
  })

  it('counts the loaded count, not the mounted Articles', () => {
    expect(isInfiniteScrollFocusEdge(9, 25, 'end')).toBe(false)
  })
})

describe('getInfiniteScrollSetSize', () => {
  it('is totalCount, else itemCount, else the mounted count', () => {
    expect(getInfiniteScrollSetSize({ totalCount: 100, itemCount: 25, mounted: 10 })).toBe(100)
    expect(getInfiniteScrollSetSize({ totalCount: -1, itemCount: 25, mounted: 10 })).toBe(-1)
    expect(getInfiniteScrollSetSize({ totalCount: undefined, itemCount: 25, mounted: 10 })).toBe(25)
    expect(
      getInfiniteScrollSetSize({ totalCount: undefined, itemCount: undefined, mounted: 10 }),
    ).toBe(10)
  })
})

describe('getInfiniteScrollEdgeDistance', () => {
  const scroller = { top: 100, bottom: 400, left: 100, right: 400 }

  it('measures the end below and the start above a vertical scroller', () => {
    const sentinel = { top: 650, bottom: 660, left: 100, right: 400 }
    expect(
      getInfiniteScrollEdgeDistance({
        side: 'end',
        orientation: 'vertical',
        rtl: false,
        sentinel,
        scroller,
      }),
    ).toBe(250)
    expect(
      getInfiniteScrollEdgeDistance({
        side: 'start',
        orientation: 'vertical',
        rtl: false,
        sentinel: { top: -150, bottom: -140, left: 100, right: 400 },
        scroller,
      }),
    ).toBe(240)
  })

  it('measures the end to the right in LTR and to the left in RTL', () => {
    const right = { top: 100, bottom: 400, left: 500, right: 510 }
    const left = { top: 100, bottom: 400, left: -10, right: 0 }
    expect(
      getInfiniteScrollEdgeDistance({
        side: 'end',
        orientation: 'horizontal',
        rtl: false,
        sentinel: right,
        scroller,
      }),
    ).toBe(100)
    expect(
      getInfiniteScrollEdgeDistance({
        side: 'end',
        orientation: 'horizontal',
        rtl: true,
        sentinel: left,
        scroller,
      }),
    ).toBe(100)
  })
})

describe('getInfiniteScrollRootMargin', () => {
  it('extends the observer on the axis only', () => {
    expect(getInfiniteScrollRootMargin('vertical', 300)).toBe('300px 0px')
    expect(getInfiniteScrollRootMargin('horizontal', 100)).toBe('0px 100px')
  })
})

describe('getInfiniteScrollAnnouncement', () => {
  it('writes each default label, with the count for loaded', () => {
    expect(getInfiniteScrollAnnouncement('loading', DEFAULT_INFINITE_SCROLL_LABELS)).toBe(
      'Loading more items',
    )
    expect(
      getInfiniteScrollAnnouncement('loaded', DEFAULT_INFINITE_SCROLL_LABELS, { count: 7 }),
    ).toBe('Items loaded: 7')
    expect(getInfiniteScrollAnnouncement('error', DEFAULT_INFINITE_SCROLL_LABELS)).toBe(
      'Could not load more items',
    )
    expect(getInfiniteScrollAnnouncement('end', DEFAULT_INFINITE_SCROLL_LABELS)).toBe(
      'No more items',
    )
  })
})

describe('ARIA builders', () => {
  it('writes aria-busy on the Feed only while loading', () => {
    expect(getInfiniteScrollFeedAriaProps({ busy: true })).toEqual({
      role: 'feed',
      'aria-busy': 'true',
    })
    expect(getInfiniteScrollFeedAriaProps({ busy: false })['aria-busy']).toBe(undefined)
  })

  it('writes aria-posinset from the index and aria-setsize from a given count', () => {
    expect(getInfiniteScrollArticleAriaProps({ index: 4, setSize: 30 })).toEqual({
      'aria-posinset': 5,
      'aria-setsize': 30,
    })
    expect(getInfiniteScrollArticleAriaProps({ index: undefined, setSize: undefined })).toEqual({
      'aria-posinset': undefined,
      'aria-setsize': undefined,
    })
  })
})
