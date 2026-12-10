import { describe, expect, it } from 'vitest'
import {
  formatOverflowListLabel,
  getOverflowListCapLayout,
  getOverflowListHideOrder,
  getOverflowListLayout,
  getOverflowListServerLayout,
  overflowListIndicatorStateAttributes,
  overflowListItemStateAttributes,
  overflowListRootStateAttributes,
} from '../src/overflow-list'
import type { OverflowListLayoutItem } from '../src/overflow-list'

const items = (count: number, overrides: Record<number, Partial<OverflowListLayoutItem>> = {}) =>
  Array.from({ length: count }, (_, index) => ({
    size: 50,
    pinned: false,
    priority: 0,
    ...overrides[index],
  }))

const layout = (
  available: number,
  options: Partial<Parameters<typeof getOverflowListLayout>[0]> = {},
) =>
  getOverflowListLayout({
    available,
    gap: 10,
    items: items(5),
    indicatorSize: 30,
    alwaysVisible: false,
    collapseFrom: 'end',
    ...options,
  })

const hiddenIndexes = (hidden: boolean[]) =>
  hidden.flatMap((value, index) => (value ? [index] : []))

describe('getOverflowListHideOrder', () => {
  it('orders by priority ascending, then from the end', () => {
    const { order } = getOverflowListHideOrder({
      items: items(4, { 1: { priority: 1 } }),
      collapseFrom: 'end',
    })
    expect(order).toEqual([3, 2, 0, 1])
  })

  it('orders from the start with collapseFrom start', () => {
    const { order } = getOverflowListHideOrder({ items: items(4), collapseFrom: 'start' })
    expect(order).toEqual([0, 1, 2, 3])
  })

  it('leaves pinned Items out of the order', () => {
    const { order } = getOverflowListHideOrder({
      items: items(4, { 3: { pinned: true } }),
      collapseFrom: 'end',
    })
    expect(order).toEqual([2, 1, 0])
  })

  it('reads a non-finite priority as 0', () => {
    const { order } = getOverflowListHideOrder({
      items: items(3, { 2: { priority: Number.NaN }, 0: { priority: 1 } }),
      collapseFrom: 'end',
    })
    expect(order).toEqual([2, 1, 0])
  })

  it.each([
    { name: 'no cap', cap: undefined, capped: 0 },
    { name: 'NaN', cap: Number.NaN, capped: 0 },
    { name: 'a cap of 3', cap: 3, capped: 2 },
    { name: 'a fractional cap', cap: 3.7, capped: 2 },
    { name: 'a negative cap', cap: -1, capped: 4 },
  ])('hides $capped Items past $name, pinned Items counting toward it', ({ cap, capped }) => {
    expect(
      getOverflowListHideOrder({
        items: items(5, { 0: { pinned: true } }),
        collapseFrom: 'end',
        maxVisibleItems: cap,
      }).capped,
    ).toBe(capped)
  })
})

describe('getOverflowListLayout', () => {
  it('hides nothing and no Indicator when every Item fits without it', () => {
    expect(layout(290)).toEqual({
      hidden: [false, false, false, false, false],
      indicatorVisible: false,
      fits: true,
    })
  })

  it('counts the 0.5px tolerance as fitting', () => {
    expect(layout(289.5).indicatorVisible).toBe(false)
    expect(layout(289.4).indicatorVisible).toBe(true)
  })

  it('reserves the Indicator and its gap once something hides', () => {
    // three Items and the Indicator: 3 * 50 + 30 + 3 * 10 = 210
    expect(hiddenIndexes(layout(210).hidden)).toEqual([3, 4])
    expect(hiddenIndexes(layout(209).hidden)).toEqual([2, 3, 4])
  })

  it('hides from the start with collapseFrom start', () => {
    expect(hiddenIndexes(layout(210, { collapseFrom: 'start' }).hidden)).toEqual([0, 1])
  })

  it('hides by priority before position', () => {
    const result = layout(210, { items: items(5, { 1: { priority: -1 } }) })
    expect(hiddenIndexes(result.hidden)).toEqual([1, 4])
  })

  it('never hides a pinned Item and reports when the rest does not fit', () => {
    const result = layout(60, { items: items(5, { 4: { pinned: true } }) })
    expect(hiddenIndexes(result.hidden)).toEqual([0, 1, 2, 3])
    expect(result.fits).toBe(false)
    expect(result.indicatorVisible).toBe(true)
  })

  it('shows the Indicator with alwaysVisible while nothing hides', () => {
    expect(layout(1000, { alwaysVisible: true })).toEqual({
      hidden: [false, false, false, false, false],
      indicatorVisible: true,
      fits: true,
    })
  })

  it('reserves nothing for a missing Indicator', () => {
    expect(hiddenIndexes(layout(170, { indicatorSize: null }).hidden)).toEqual([3, 4])
  })

  it('applies the cap before measuring and only hides more', () => {
    expect(hiddenIndexes(layout(1000, { maxVisibleItems: 3 }).hidden)).toEqual([3, 4])
    expect(hiddenIndexes(layout(150, { maxVisibleItems: 3 }).hidden)).toEqual([2, 3, 4])
  })

  it('lays out an empty row', () => {
    expect(layout(0, { items: [] })).toEqual({ hidden: [], indicatorVisible: false, fits: true })
  })
})

describe('getOverflowListServerLayout', () => {
  it('hides the Items past the cap by render order from the collapse side, ignoring priority', () => {
    const items5 = items(5, { 3: { priority: 5 }, 4: { priority: 5 }, 2: { pinned: true } })
    expect(
      hiddenIndexes(
        getOverflowListServerLayout({ items: items5, collapseFrom: 'end', maxVisibleItems: 3 })
          .hidden,
      ),
    ).toEqual([3, 4])
    const result = getOverflowListServerLayout({
      items: items(5, { 0: { priority: 1 }, 2: { pinned: true } }),
      collapseFrom: 'start',
      maxVisibleItems: 3,
    })
    expect(hiddenIndexes(result.hidden)).toEqual([0, 1])
    expect(result.indicatorVisible).toBe(true)
  })

  it('hides nothing without a cap and shows the Indicator only with alwaysVisible', () => {
    expect(getOverflowListServerLayout({ items: items(3), collapseFrom: 'end' })).toEqual({
      hidden: [false, false, false],
      indicatorVisible: false,
    })
    expect(
      getOverflowListServerLayout({ items: items(3), collapseFrom: 'end', alwaysVisible: true })
        .indicatorVisible,
    ).toBe(true)
  })
})

describe('getOverflowListCapLayout', () => {
  it('hides the Items past the cap in hide order, priority first', () => {
    const result = getOverflowListCapLayout({
      items: items(5, { 0: { priority: 1 }, 2: { pinned: true } }),
      collapseFrom: 'start',
      maxVisibleItems: 3,
    })
    expect(hiddenIndexes(result.hidden)).toEqual([1, 3])
    expect(result.indicatorVisible).toBe(true)
  })
})

describe('formatOverflowListLabel', () => {
  it('names the trigger with the default label', () => {
    expect(formatOverflowListLabel(undefined, 3)).toBe('More items')
  })

  it('replaces {count} with the hidden count', () => {
    expect(formatOverflowListLabel({ indicator: '{count} more' }, 3)).toBe('3 more')
  })
})

describe('state attributes', () => {
  it('writes data-overflowing and data-orientation on the Root, not the count', () => {
    expect(overflowListRootStateAttributes.hiddenCount?.(2)).toBe(null)
    expect(overflowListRootStateAttributes.overflowing?.(true)).toEqual({ 'data-overflowing': '' })
    expect(overflowListRootStateAttributes.overflowing?.(false)).toBe(null)
    expect(overflowListRootStateAttributes.orientation?.('vertical')).toEqual({
      'data-orientation': 'vertical',
    })
  })

  it('writes data-pinned on an Item and leaves hidden to the attribute', () => {
    expect(overflowListItemStateAttributes.hidden?.(true)).toBe(null)
    expect(overflowListItemStateAttributes.pinned?.(true)).toEqual({ 'data-pinned': '' })
  })

  it('always writes data-hidden-count on the Indicator', () => {
    expect(overflowListIndicatorStateAttributes.hiddenCount?.(0)).toEqual({
      'data-hidden-count': '0',
    })
    expect(overflowListIndicatorStateAttributes.label?.('More')).toBe(null)
  })
})
