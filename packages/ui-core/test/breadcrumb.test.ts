import { describe, expect, it } from 'vitest'
import {
  DEFAULT_BREADCRUMB_LABELS,
  getBreadcrumbCollapse,
  getBreadcrumbCollapseWarning,
  getBreadcrumbEllipsisLabel,
  getBreadcrumbEllipsisProps,
  getBreadcrumbEntries,
  getBreadcrumbLabels,
  getBreadcrumbLinkProps,
  getBreadcrumbPageProps,
  getBreadcrumbRootProps,
  getBreadcrumbSeparatorProps,
} from '../src/breadcrumb'
import type { BreadcrumbEntry } from '../src/breadcrumb'

const LEVELS = ['Home', 'Docs', 'Components', 'Navigation', 'Breadcrumb', 'API', 'Props']

function show(entries: BreadcrumbEntry<string>[]) {
  return entries
    .map((entry) => (entry.type === 'item' ? entry.item : `…(${entry.items.join(',')})`))
    .join(' ')
}

function trail(count: number) {
  return LEVELS.slice(0, count)
}

describe('getBreadcrumbCollapse', () => {
  const counts = Array.from({ length: 13 }, (_, count) => count)
  const maxes = [undefined, 1, 2, 3, 4, 5, 6, 7, 8]
  const kept = [0, 1, 2, 3]

  it('holds its properties over every count, maxItems and kept levels', () => {
    for (const count of counts) {
      for (const maxItems of maxes) {
        for (const before of kept) {
          for (const after of kept) {
            const collapse = getBreadcrumbCollapse(count, maxItems, before, after)
            if (maxItems == null || count <= maxItems) {
              expect(collapse).toBe(null)
              continue
            }
            if (collapse == null) {
              const keptBefore = before
              const keptAfter = Math.max(1, after)
              expect(count - keptBefore - keptAfter).toBeLessThan(2)
              continue
            }
            expect(collapse.end - collapse.start).toBeGreaterThanOrEqual(2)
            expect(collapse.start).toBe(before)
            expect(collapse.end).toBeLessThan(count)
            expect(count - collapse.end).toBe(Math.max(1, after))
            const visible = [
              ...Array.from({ length: collapse.start }, (_, index) => index),
              ...Array.from({ length: count - collapse.end }, (_, index) => collapse.end + index),
            ]
            const hidden = Array.from(
              { length: collapse.end - collapse.start },
              (_, index) => collapse.start + index,
            )
            expect(visible).toContain(count - 1)
            expect([
              ...visible.slice(0, collapse.start),
              ...hidden,
              ...visible.slice(collapse.start),
            ]).toEqual(Array.from({ length: count }, (_, index) => index))
          }
        }
      }
    }
  })

  it.each([
    { name: 'seven levels, maxItems 4, 1 + 2', args: [7, 4, 1, 2], expected: { start: 1, end: 5 } },
    { name: 'five levels, maxItems 4, 1 + 2', args: [5, 4, 1, 2], expected: { start: 1, end: 3 } },
    { name: 'one level would hide', args: [4, 3, 1, 2], expected: null },
    { name: 'a threshold, not a total', args: [6, 3, 2, 2], expected: { start: 2, end: 4 } },
    { name: 'kept levels reach the count', args: [5, 2, 3, 2], expected: null },
    { name: 'fewer levels than maxItems', args: [3, 5, 1, 1], expected: null },
    { name: 'maxItems not given', args: [12, undefined, 1, 1], expected: null },
    { name: 'the defaults keep one at each end', args: [5, 3], expected: { start: 1, end: 4 } },
    {
      name: 'itemsAfterCollapse 0 keeps the last',
      args: [6, 3, 1, 0],
      expected: { start: 1, end: 5 },
    },
    {
      name: 'itemsBeforeCollapse 0 hides from the root',
      args: [5, 2, 0, 1],
      expected: { start: 0, end: 4 },
    },
    {
      name: 'negative kept levels are clamped',
      args: [5, 2, -3, -3],
      expected: { start: 0, end: 4 },
    },
    {
      name: 'maxItems under 1 is clamped to 1',
      args: [4, 0, 1, 1],
      expected: { start: 1, end: 3 },
    },
    { name: 'a negative count is clamped to 0', args: [-2, 1, 1, 1], expected: null },
  ])('$name', ({ args, expected }) => {
    const [count, maxItems, before, after] = args as [number, number | undefined, number?, number?]
    expect(getBreadcrumbCollapse(count, maxItems, before, after)).toEqual(expected)
  })
})

describe('getBreadcrumbCollapseWarning', () => {
  it('warns when the kept levels reach maxItems', () => {
    expect(
      getBreadcrumbCollapseWarning({ maxItems: 3, itemsBeforeCollapse: 2, itemsAfterCollapse: 1 }),
    ).toMatch(/^Breadcrumb: /)
    expect(getBreadcrumbCollapseWarning({ maxItems: 2 })).not.toBe(null)
  })

  it('does not warn when the kept levels are below maxItems or maxItems is absent', () => {
    expect(getBreadcrumbCollapseWarning({ maxItems: 3 })).toBe(null)
    expect(
      getBreadcrumbCollapseWarning({ maxItems: 4, itemsBeforeCollapse: 1, itemsAfterCollapse: 2 }),
    ).toBe(null)
    expect(getBreadcrumbCollapseWarning({ itemsBeforeCollapse: 5 })).toBe(null)
  })

  it('counts itemsAfterCollapse as at least 1', () => {
    expect(
      getBreadcrumbCollapseWarning({ maxItems: 2, itemsBeforeCollapse: 1, itemsAfterCollapse: 0 }),
    ).not.toBe(null)
  })
})

describe('getBreadcrumbEntries', () => {
  it('returns every level when it does not collapse, first and last at the ends', () => {
    const entries = getBreadcrumbEntries(trail(3))
    expect(entries).toEqual([
      { type: 'item', item: 'Home', index: 0, key: 'item-0', first: true, last: false },
      { type: 'item', item: 'Docs', index: 1, key: 'item-1', first: false, last: false },
      { type: 'item', item: 'Components', index: 2, key: 'item-2', first: false, last: true },
    ])
  })

  it('puts the hidden levels in one ellipsis entry with their range and label', () => {
    const entries = getBreadcrumbEntries(LEVELS, {
      maxItems: 4,
      itemsBeforeCollapse: 1,
      itemsAfterCollapse: 2,
    })
    expect(show(entries)).toBe('Home …(Docs,Components,Navigation,Breadcrumb) API Props')
    expect(entries[1]).toEqual({
      type: 'ellipsis',
      items: ['Docs', 'Components', 'Navigation', 'Breadcrumb'],
      start: 1,
      end: 5,
      key: 'ellipsis',
      label: 'Show hidden levels',
    })
    expect(entries.map((entry) => entry.key)).toEqual(['item-0', 'ellipsis', 'item-5', 'item-6'])
    expect(entries[2]).toMatchObject({ index: 5, first: false, last: false })
    expect(entries[3]).toMatchObject({ index: 6, first: false, last: true })
  })

  it('does not collapse one level', () => {
    expect(show(getBreadcrumbEntries(trail(4), { maxItems: 3, itemsAfterCollapse: 2 }))).toBe(
      'Home Docs Components Navigation',
    )
  })

  it('keeps every level when there are fewer than the app slices for', () => {
    expect(show(getBreadcrumbEntries(trail(2), { maxItems: 3 }))).toBe('Home Docs')
  })

  it('marks no item first when the ellipsis renders first', () => {
    const entries = getBreadcrumbEntries(trail(5), { maxItems: 2, itemsBeforeCollapse: 0 })
    expect(show(entries)).toBe('…(Home,Docs,Components,Navigation) Breadcrumb')
    expect(entries[1]).toMatchObject({ first: false, last: true })
  })

  it('marks one entry both first and last for a single level', () => {
    expect(getBreadcrumbEntries(['Home'])).toEqual([
      { type: 'item', item: 'Home', index: 0, key: 'item-0', first: true, last: true },
    ])
  })

  it('returns no entries for no levels', () => {
    expect(getBreadcrumbEntries([], { maxItems: 1 })).toEqual([])
  })

  it('formats the ellipsis label with the hidden count', () => {
    const labels = getBreadcrumbLabels({ ellipsis: 'Show {count} more' })
    const entries = getBreadcrumbEntries(LEVELS, { maxItems: 3 }, labels)
    expect(entries[1]).toMatchObject({ type: 'ellipsis', label: 'Show 5 more' })
  })
})

describe('labels', () => {
  it('defaults to English', () => {
    expect(getBreadcrumbLabels(undefined)).toEqual(DEFAULT_BREADCRUMB_LABELS)
    expect(DEFAULT_BREADCRUMB_LABELS).toEqual({
      root: 'Breadcrumb',
      ellipsis: 'Show hidden levels',
    })
  })

  it('applies overrides and ignores an undefined one', () => {
    const labels = getBreadcrumbLabels({ root: 'Ekmek kırıntısı', ellipsis: undefined })
    expect(labels).toEqual({ root: 'Ekmek kırıntısı', ellipsis: 'Show hidden levels' })
  })

  it('replaces every {count}', () => {
    expect(
      getBreadcrumbEllipsisLabel({ root: '', ellipsis: '{count} hidden, show {count}' }, 3),
    ).toBe('3 hidden, show 3')
  })
})

describe('props', () => {
  it('names the Root unless the app names it', () => {
    expect(getBreadcrumbRootProps(DEFAULT_BREADCRUMB_LABELS, false)).toEqual({
      'aria-label': 'Breadcrumb',
    })
    expect(getBreadcrumbRootProps(DEFAULT_BREADCRUMB_LABELS, true)).toEqual({
      'aria-label': undefined,
    })
  })

  it('marks an active Link as the current page', () => {
    expect(getBreadcrumbLinkProps(true)).toEqual({ 'aria-current': 'page', 'data-active': '' })
    expect(getBreadcrumbLinkProps(false)).toEqual({})
  })

  it('gives the Page aria-current only', () => {
    expect(getBreadcrumbPageProps()).toEqual({ 'aria-current': 'page' })
  })

  it('hides the Separator and the Ellipsis', () => {
    expect(getBreadcrumbSeparatorProps()).toEqual({ 'aria-hidden': true })
    expect(getBreadcrumbEllipsisProps()).toEqual({ 'aria-hidden': true })
  })
})
