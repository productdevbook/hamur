import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PAGINATION_LABELS,
  PAGINATION_CONTROL_REASONS,
  clampPaginationPage,
  formatPaginationLabel,
  getPaginationControlState,
  getPaginationItemLabel,
  getPaginationItemRange,
  getPaginationLabels,
  getPaginationModel,
  getPaginationPageAfterPageSizeChange,
  getPaginationPageCount,
  getPaginationPageSizeOptions,
  getPaginationRange,
  getPaginationSlotCount,
  getPaginationStatusMessage,
  getPaginationTotalPages,
  getPaginationValueText,
} from '../src/pagination'
import type { PaginationEntry, PaginationInput } from '../src/pagination'
import { REASONS } from '../src/events'

function show(entries: PaginationEntry[]) {
  return entries.map((entry) => (entry.type === 'page' ? String(entry.value) : '…')).join(' ')
}

function rangeOf(
  page: number,
  totalPages: number | null,
  options: Partial<{ siblingCount: number; boundaryCount: number; fixedItems: boolean }> = {},
) {
  return show(
    getPaginationRange({
      page,
      totalPages,
      siblingCount: options.siblingCount ?? 1,
      boundaryCount: options.boundaryCount ?? 1,
      fixedItems: options.fixedItems ?? true,
    }),
  )
}

function model(overrides: Partial<PaginationInput> = {}) {
  return getPaginationModel({
    value: 1,
    totalPages: 10,
    pageSize: 10,
    siblingCount: 1,
    boundaryCount: 1,
    fixedItems: true,
    hasNextPage: true,
    disabled: false,
    ...overrides,
  })
}

describe('getPaginationRange', () => {
  it.each([
    { page: 1, expected: '1 2 3 4 5 … 10' },
    { page: 2, expected: '1 2 3 4 5 … 10' },
    { page: 3, expected: '1 2 3 4 5 … 10' },
    { page: 4, expected: '1 2 3 4 5 … 10' },
    { page: 5, expected: '1 … 4 5 6 … 10' },
    { page: 6, expected: '1 … 5 6 7 … 10' },
    { page: 7, expected: '1 … 6 7 8 9 10' },
    { page: 8, expected: '1 … 6 7 8 9 10' },
    { page: 10, expected: '1 … 6 7 8 9 10' },
  ])('10 pages, page $page: $expected', ({ page, expected }) => {
    expect(rangeOf(page, 10)).toBe(expected)
  })

  it.each([
    { total: 0, page: 1, expected: '' },
    { total: 1, page: 1, expected: '1' },
    { total: 7, page: 4, expected: '1 2 3 4 5 6 7' },
    { total: 8, page: 1, expected: '1 2 3 4 5 … 8' },
    { total: 8, page: 4, expected: '1 2 3 4 5 … 8' },
    { total: 8, page: 5, expected: '1 … 4 5 6 7 8' },
  ])('$total pages, page $page: "$expected"', ({ total, page, expected }) => {
    expect(rangeOf(page, total)).toBe(expected)
  })

  it.each([
    { siblingCount: 0, boundaryCount: 0, page: 5, expected: '… 5 …' },
    { siblingCount: 0, boundaryCount: 0, page: 1, expected: '1 2 …' },
    { siblingCount: 0, boundaryCount: 0, page: 10, expected: '… 9 10' },
    { siblingCount: 1, boundaryCount: 0, page: 1, expected: '1 2 3 4 …' },
    { siblingCount: 1, boundaryCount: 0, page: 10, expected: '… 7 8 9 10' },
    { siblingCount: 2, boundaryCount: 2, page: 7, expected: '1 2 … 5 6 7 8 9 … 12 13' },
    { siblingCount: 2, boundaryCount: 2, page: 1, expected: '1 2 3 4 5 6 7 8 … 12 13' },
  ])(
    'siblingCount $siblingCount, boundaryCount $boundaryCount, page $page: $expected',
    ({ siblingCount, boundaryCount, page, expected }) => {
      const total = boundaryCount === 2 ? 13 : 10
      expect(rangeOf(page, total, { siblingCount, boundaryCount })).toBe(expected)
    },
  )

  it('keys pages by number and ellipses by side', () => {
    const entries = getPaginationRange({
      page: 5,
      totalPages: 10,
      siblingCount: 1,
      boundaryCount: 1,
      fixedItems: true,
    })
    expect(entries.map((entry) => entry.key)).toEqual([
      'page-1',
      'ellipsis-start',
      'page-4',
      'page-5',
      'page-6',
      'ellipsis-end',
      'page-10',
    ])
    expect(entries[1]).toEqual({ type: 'ellipsis', position: 'start', key: 'ellipsis-start' })
  })

  it('clamps an out-of-range page before building the range', () => {
    expect(rangeOf(40, 10)).toBe('1 … 6 7 8 9 10')
    expect(rangeOf(-3, 10)).toBe('1 2 3 4 5 … 10')
  })

  describe('prop: fixedItems', () => {
    it.each([
      { page: 1, expected: '1 2 … 10' },
      { page: 2, expected: '1 2 3 … 10' },
      { page: 3, expected: '1 2 3 4 … 10' },
      { page: 5, expected: '1 … 4 5 6 … 10' },
      { page: 9, expected: '1 … 8 9 10' },
      { page: 10, expected: '1 … 9 10' },
    ])('false, 10 pages, page $page: $expected', ({ page, expected }) => {
      expect(rangeOf(page, 10, { fixedItems: false })).toBe(expected)
    })

    it('false still shows a one-page gap as the page', () => {
      expect(rangeOf(4, 10, { fixedItems: false })).toBe('1 2 3 4 5 … 10')
    })
  })

  describe('unknown total', () => {
    it.each([
      { page: 1, siblingCount: 1, boundaryCount: 1, expected: '1' },
      { page: 3, siblingCount: 1, boundaryCount: 1, expected: '1 2 3' },
      { page: 4, siblingCount: 1, boundaryCount: 1, expected: '1 2 3 4' },
      { page: 8, siblingCount: 1, boundaryCount: 1, expected: '1 … 7 8' },
      { page: 8, siblingCount: 1, boundaryCount: 0, expected: '… 7 8' },
      { page: 8, siblingCount: 0, boundaryCount: 0, expected: '… 8' },
      { page: 8, siblingCount: 2, boundaryCount: 2, expected: '1 2 … 6 7 8' },
    ])(
      'page $page, siblingCount $siblingCount, boundaryCount $boundaryCount: $expected',
      ({ page, siblingCount, boundaryCount, expected }) => {
        expect(rangeOf(page, null, { siblingCount, boundaryCount })).toBe(expected)
      },
    )
  })

  const cases: Array<{
    totalPages: number
    siblingCount: number
    boundaryCount: number
    page: number
    fixedItems: boolean
  }> = []
  for (let totalPages = 0; totalPages <= 12; totalPages += 1) {
    for (let siblingCount = 0; siblingCount <= 2; siblingCount += 1) {
      for (let boundaryCount = 0; boundaryCount <= 2; boundaryCount += 1) {
        for (let page = 1; page <= Math.max(totalPages, 1); page += 1) {
          for (const fixedItems of [true, false]) {
            cases.push({ totalPages, siblingCount, boundaryCount, page, fixedItems })
          }
        }
      }
    }
  }

  it('covers every case of 0 to 12 pages and counts 0 to 2', () => {
    expect(cases.length).toBe(2 * 9 * (1 + 78))
  })

  it.each(cases)(
    'properties: $totalPages pages, siblings $siblingCount, boundary $boundaryCount, page $page, fixed $fixedItems',
    (options) => {
      const { totalPages, siblingCount, boundaryCount, page, fixedItems } = options
      const entries = getPaginationRange(options)
      const pages = entries.flatMap((entry) => (entry.type === 'page' ? [entry.value] : []))
      const slots = getPaginationSlotCount(siblingCount, boundaryCount)

      if (totalPages === 0) {
        expect(entries).toEqual([])
        return
      }
      if (totalPages <= slots) {
        expect(pages).toEqual(Array.from({ length: totalPages }, (_, index) => index + 1))
      } else if (fixedItems) {
        expect(entries.length).toBe(slots)
      }
      expect(pages).toContain(page)
      expect(pages.every((value, index) => index === 0 || value > pages[index - 1])).toBe(true)
      expect(pages.every((value) => value >= 1 && value <= totalPages)).toBe(true)
      for (let value = 1; value <= Math.min(boundaryCount, totalPages); value += 1) {
        expect(pages).toContain(value)
        expect(pages).toContain(totalPages - value + 1)
      }
      for (let value = page - siblingCount; value <= page + siblingCount; value += 1) {
        if (value >= 1 && value <= totalPages) {
          expect(pages).toContain(value)
        }
      }
      // Pages in a row are consecutive, and an ellipsis hides more than one page.
      let previous = 0
      entries.forEach((entry, index) => {
        if (entry.type === 'page') {
          if (index === 0 || entries[index - 1].type === 'page') {
            expect(entry.value - previous).toBe(1)
          }
          previous = entry.value
        } else {
          const next = entries[index + 1]
          const nextValue = next?.type === 'page' ? next.value : totalPages + 1
          expect(nextValue - previous - 1).toBeGreaterThan(1)
          expect(entry.position).toBe(nextValue <= page ? 'start' : 'end')
        }
      })
      const last = entries[entries.length - 1]
      if (last.type === 'page') {
        expect(last.value).toBe(totalPages)
      }
      expect(new Set(entries.map((entry) => entry.key)).size).toBe(entries.length)
    },
  )
})

describe('clampPaginationPage', () => {
  it.each([
    { page: 0, totalPages: 10, expected: 1 },
    { page: 11, totalPages: 10, expected: 10 },
    { page: 3.7, totalPages: 10, expected: 3 },
    { page: Number.NaN, totalPages: 10, expected: 1 },
    { page: 4, totalPages: 0, expected: 1 },
    { page: 400, totalPages: null, expected: 400 },
    { page: -1, totalPages: null, expected: 1 },
  ])('$page of $totalPages is $expected', ({ page, totalPages, expected }) => {
    expect(clampPaginationPage(page, totalPages)).toBe(expected)
  })
})

describe('getPaginationPageCount', () => {
  it.each([
    { itemCount: 0, pageSize: 10, expected: 0 },
    { itemCount: 1, pageSize: 10, expected: 1 },
    { itemCount: 95, pageSize: 10, expected: 10 },
    { itemCount: 100, pageSize: 10, expected: 10 },
    { itemCount: 7, pageSize: 1, expected: 7 },
    { itemCount: -5, pageSize: 10, expected: 0 },
  ])(
    '$itemCount items of $pageSize per page: $expected pages',
    ({ itemCount, pageSize, expected }) => {
      expect(getPaginationPageCount(itemCount, pageSize)).toBe(expected)
    },
  )
})

describe('getPaginationItemRange', () => {
  it.each([
    { page: 1, pageSize: 10, itemCount: 0, expected: { start: 0, end: 0 } },
    { page: 1, pageSize: 10, itemCount: 95, expected: { start: 1, end: 10 } },
    { page: 10, pageSize: 10, itemCount: 95, expected: { start: 91, end: 95 } },
    { page: 12, pageSize: 10, itemCount: 95, expected: { start: 91, end: 95 } },
    { page: 3, pageSize: 1, itemCount: 7, expected: { start: 3, end: 3 } },
    { page: 3, pageSize: 20, itemCount: null, expected: { start: 41, end: 60 } },
  ])(
    'page $page, $pageSize per page, $itemCount items',
    ({ page, pageSize, itemCount, expected }) => {
      expect(getPaginationItemRange(page, pageSize, itemCount)).toEqual(expected)
    },
  )
})

describe('getPaginationPageAfterPageSizeChange', () => {
  it.each([
    { page: 3, from: 10, to: 20, expected: 2 },
    { page: 3, from: 10, to: 50, expected: 1 },
    { page: 2, from: 50, to: 10, expected: 6 },
    { page: 1, from: 10, to: 100, expected: 1 },
    { page: 10, from: 10, to: 10, expected: 10 },
  ])('page $page at $from per page is page $expected at $to', ({ page, from, to, expected }) => {
    expect(getPaginationPageAfterPageSizeChange(page, from, to)).toBe(expected)
  })

  it('keeps the first item of the old page on the new page', () => {
    for (const from of [1, 3, 10, 25]) {
      for (const to of [1, 4, 10, 50]) {
        for (let page = 1; page <= 20; page += 1) {
          const firstItem = (page - 1) * from + 1
          const next = getPaginationPageAfterPageSizeChange(page, from, to)
          expect(firstItem).toBeGreaterThanOrEqual((next - 1) * to + 1)
          expect(firstItem).toBeLessThanOrEqual(next * to)
        }
      }
    }
  })
})

describe('getPaginationPageSizeOptions', () => {
  it('defaults to 10, 20, 50 and 100', () => {
    expect(getPaginationPageSizeOptions(undefined, 20)).toEqual([10, 20, 50, 100])
  })

  it('adds the current size in order when the options lack it', () => {
    expect(getPaginationPageSizeOptions([10, 50], 25)).toEqual([10, 25, 50])
  })
})

describe('getPaginationTotalPages', () => {
  it('prefers totalPages over itemCount', () => {
    expect(getPaginationTotalPages({ totalPages: 3, itemCount: 95, pageSize: 10 })).toBe(3)
  })

  it('derives the count from itemCount and pageSize', () => {
    expect(getPaginationTotalPages({ itemCount: 95, pageSize: 20 })).toBe(5)
  })

  it('is unknown without either', () => {
    expect(getPaginationTotalPages({ pageSize: 10 })).toBe(null)
  })
})

describe('labels', () => {
  it('has the English defaults', () => {
    expect(getPaginationLabels(undefined)).toEqual(DEFAULT_PAGINATION_LABELS)
    expect(DEFAULT_PAGINATION_LABELS.root).toBe('Pagination')
    expect(DEFAULT_PAGINATION_LABELS.page).toBe('Page {page}')
  })

  it('applies overrides and ignores undefined ones', () => {
    const labels = getPaginationLabels({ next: 'Sonraki', previous: undefined })
    expect(labels.next).toBe('Sonraki')
    expect(labels.previous).toBe('Previous page')
  })

  it('substitutes known names and keeps unknown ones', () => {
    expect(formatPaginationLabel('{page}/{totalPages} {other}', { page: 2, totalPages: 9 })).toBe(
      '2/9 {other}',
    )
  })

  it('names an Item, Value and Status from the model', () => {
    const current = model({ value: 3 })
    expect(getPaginationItemLabel(current, 7)).toBe('Page 7')
    expect(getPaginationValueText(current)).toBe('Page 3 of 10')
    expect(getPaginationStatusMessage(current)).toBe('Page 3 of 10')
  })

  it('uses the item range in Status when itemCount is known', () => {
    const current = model({ value: 10, totalPages: undefined, itemCount: 95 })
    expect(getPaginationStatusMessage(current)).toBe('Showing 91–95 of 95')
    expect(getPaginationValueText(current)).toBe('Page 10 of 10')
  })

  it('drops the total while it is unknown', () => {
    const current = model({ value: 4, totalPages: undefined })
    expect(getPaginationValueText(current)).toBe('Page 4')
    expect(getPaginationStatusMessage(current)).toBe('Page 4')
  })
})

describe('getPaginationModel', () => {
  it('clamps an out-of-range value and says so', () => {
    const current = model({ value: 12 })
    expect(current.page).toBe(10)
    expect(current.outOfRange).toBe(true)
    expect(model({ value: 4 }).outOfRange).toBe(false)
  })

  it('takes the page count from itemCount', () => {
    const current = model({ totalPages: undefined, itemCount: 95, pageSize: 20 })
    expect(current.totalPages).toBe(5)
    expect(current.itemCount).toBe(95)
  })
})

describe('getPaginationControlState', () => {
  it.each([
    { page: 1, control: 'first', expected: { page: 1, disabled: true } },
    { page: 1, control: 'previous', expected: { page: 1, disabled: true } },
    { page: 1, control: 'next', expected: { page: 2, disabled: false } },
    { page: 1, control: 'last', expected: { page: 10, disabled: false } },
    { page: 5, control: 'first', expected: { page: 1, disabled: false } },
    { page: 5, control: 'previous', expected: { page: 4, disabled: false } },
    { page: 10, control: 'next', expected: { page: 10, disabled: true } },
    { page: 10, control: 'last', expected: { page: 10, disabled: true } },
  ] as const)('$control on page $page of 10', ({ page, control, expected }) => {
    expect(getPaginationControlState(control, model({ value: page }))).toEqual(expected)
  })

  it.each(['first', 'previous', 'next', 'last'] as const)(
    '%s is disabled with no pages',
    (control) => {
      expect(getPaginationControlState(control, model({ totalPages: 0 })).disabled).toBe(true)
    },
  )

  it.each(['first', 'previous', 'next', 'last'] as const)(
    '%s is disabled on a disabled root',
    (control) => {
      expect(getPaginationControlState(control, model({ value: 5, disabled: true })).disabled).toBe(
        true,
      )
    },
  )

  it('enables Next while the total is unknown and hasNextPage holds', () => {
    const unknown = model({ value: 4, totalPages: undefined })
    expect(getPaginationControlState('next', unknown)).toEqual({ page: 5, disabled: false })
    expect(getPaginationControlState('next', { ...unknown, hasNextPage: false }).disabled).toBe(
      true,
    )
    expect(getPaginationControlState('last', unknown).disabled).toBe(true)
  })

  it('names a reason after each control', () => {
    expect(PAGINATION_CONTROL_REASONS).toEqual({
      first: 'first-press',
      previous: 'previous-press',
      next: 'next-press',
      last: 'last-press',
    })
    expect(REASONS.pageSizeChange).toBe('page-size-change')
    expect(REASONS.itemPress).toBe('item-press')
  })
})
