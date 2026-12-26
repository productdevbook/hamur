import { describe, expect, it } from 'vitest'
import {
  LIST_PAGE_SIZE,
  SizeLedger,
  createEdgeTrigger,
  diffEdges,
  fromLogicalOffset,
  getAlignedOffset,
  getAnchorCorrection,
  getGridRows,
  getInitialRange,
  getRange,
  getVirtualizerChangeScroll,
  getVirtualizerItemAria,
  getVirtualizerState,
  resolveVirtualizerItemAria,
  splitRetained,
  toLogicalOffset,
  virtualizerStateAttributes,
} from '../src/virtualizer'
import { LISTBOX_PAGE_SIZE } from '../src/listbox'

function random(seed: number) {
  let state = seed
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
}

describe('SizeLedger', () => {
  it('matches a naive prefix sum over 1,000 random sizes after random sets', () => {
    const next = random(7)
    const count = 1000
    const estimate = (index: number) => 20 + (index % 5)
    const ledger = new SizeLedger({ count, estimate })
    const sizes = Array.from({ length: count }, (_, index) => estimate(index))
    for (let step = 0; step < 600; step += 1) {
      const index = Math.floor(next() * count)
      const size = 10 + Math.floor(next() * 100)
      ledger.set(index, size)
      sizes[index] = size
    }
    let sum = 0
    for (let index = 0; index <= count; index += 1) {
      expect(ledger.offsetOf(index)).toBe(sum)
      if (index < count) {
        expect(ledger.sizeOf(index)).toBe(sizes[index])
        sum += sizes[index]
      }
    }
    expect(ledger.total()).toBe(sum)
  })

  it('replaces a numeric estimate by the average of measured items after three samples', () => {
    const ledger = new SizeLedger({ count: 10, estimate: 32 })
    ledger.set(0, 40)
    ledger.set(1, 40)
    expect(ledger.sizeOf(5)).toBe(32)
    expect(ledger.total()).toBe(80 + 8 * 32)
    ledger.set(2, 40)
    expect(ledger.sizeOf(5)).toBe(40)
    expect(ledger.total()).toBe(400)
  })

  it('never replaces a function estimate', () => {
    const ledger = new SizeLedger({ count: 10, estimate: () => 32 })
    ledger.set(0, 40)
    ledger.set(1, 40)
    ledger.set(2, 40)
    expect(ledger.sizeOf(5)).toBe(32)
  })

  it('keeps headers out of the average and estimates them on their own', () => {
    const ledger = new SizeLedger({ count: 6, estimate: 30, headers: [0, 3], headerEstimate: 20 })
    expect(ledger.total()).toBe(20 + 30 + 30 + 20 + 30 + 30)
    ledger.set(1, 50)
    ledger.set(2, 50)
    ledger.set(4, 50)
    ledger.set(0, 24)
    expect(ledger.sizeOf(3)).toBe(20)
    expect(ledger.sizeOf(5)).toBe(50)
    expect(ledger.offsetOf(3)).toBe(24 + 50 + 50)
    expect(ledger.isHeader(3)).toBe(true)
  })

  it('finds the entry at an offset: at 0, inside a row, on a boundary and past the end', () => {
    const ledger = new SizeLedger({ count: 4, estimate: () => 10 })
    ledger.set(1, 30)
    expect(ledger.indexAtOffset(0)).toBe(0)
    expect(ledger.indexAtOffset(25)).toBe(1)
    expect(ledger.indexAtOffset(10)).toBe(1)
    expect(ledger.indexAtOffset(40)).toBe(2)
    expect(ledger.indexAtOffset(10_000)).toBe(3)
    expect(ledger.indexAtOffset(-5)).toBe(0)
    expect(new SizeLedger({ count: 0, estimate: 10 }).indexAtOffset(0)).toBe(-1)
  })

  it('computes fixed sizes without measurement', () => {
    const ledger = new SizeLedger({ count: 100, estimate: 32, fixed: 20 })
    ledger.set(3, 99)
    expect(ledger.sizeOf(3)).toBe(20)
    expect(ledger.offsetOf(50)).toBe(1000)
    expect(ledger.total()).toBe(2000)
    expect(ledger.indexAtOffset(1019)).toBe(50)
    expect(ledger.isMeasured(3)).toBe(true)
  })

  it('drops measured sizes on reset', () => {
    const ledger = new SizeLedger({ count: 3, estimate: 10 })
    ledger.set(1, 50)
    ledger.reset()
    expect(ledger.total()).toBe(30)
    expect(ledger.isMeasured(1)).toBe(false)
  })
})

describe('getRange', () => {
  const ledger = new SizeLedger({ count: 1000, estimate: 10, fixed: 10 })
  const base = { viewport: 100, overscanPx: 40, minRows: 0, count: 1000, ledger }

  it('covers the viewport at offset 0', () => {
    expect(getRange({ ...base, offset: 0, direction: 'none' })).toEqual({ start: 0, end: 12 })
  })

  it('stops at the end', () => {
    expect(getRange({ ...base, offset: 9900, direction: 'none' })).toEqual({
      start: 988,
      end: 1000,
    })
  })

  it('splits the overscan at rest and puts it ahead while scrolling', () => {
    expect(getRange({ ...base, offset: 500, direction: 'none' })).toEqual({ start: 48, end: 62 })
    expect(getRange({ ...base, offset: 500, direction: 'forward' })).toEqual({
      start: 50,
      end: 64,
    })
    expect(getRange({ ...base, offset: 500, direction: 'backward' })).toEqual({
      start: 46,
      end: 60,
    })
  })

  it('holds at least `minRows` rows', () => {
    expect(getRange({ ...base, offset: 0, viewport: 10, direction: 'none', minRows: 15 })).toEqual({
      start: 0,
      end: 15,
    })
    expect(
      getRange({ ...base, offset: 9990, viewport: 10, direction: 'none', minRows: 15 }),
    ).toEqual({ start: 985, end: 1000 })
  })

  it('is empty without entries', () => {
    expect(getRange({ ...base, count: 0, offset: 0, direction: 'none' })).toEqual({
      start: 0,
      end: 0,
    })
  })
})

describe('splitRetained', () => {
  const range = { start: 10, end: 20 }

  it('puts an index equal to the exclusive end after the window', () => {
    expect(splitRetained(range, [20], 100)).toEqual({ before: [], after: [20] })
  })

  it('puts `start - 1` before the window', () => {
    expect(splitRetained(range, [9], 100)).toEqual({ before: [9], after: [] })
  })

  it('leaves out `start` and `end - 1`, which the window renders', () => {
    expect(splitRetained(range, [10, 19], 100)).toEqual({ before: [], after: [] })
  })

  it('removes duplicates and sorts', () => {
    expect(splitRetained(range, [40, 3, 40, 1, 3], 100)).toEqual({
      before: [1, 3],
      after: [40],
    })
  })

  it('drops indices outside the collection', () => {
    expect(splitRetained(range, [-1, 100, 250, null, undefined, 2.5], 100)).toEqual({
      before: [],
      after: [],
    })
  })
})

describe('getAlignedOffset', () => {
  const metrics = { offset: 500, size: 40 }

  it('aligns to each edge and the center, with padding', () => {
    expect(getAlignedOffset(metrics, 'start', 200, 8, 4, 0)).toBe(492)
    expect(getAlignedOffset(metrics, 'end', 200, 8, 4, 0)).toBe(344)
    expect(getAlignedOffset(metrics, 'center', 200, 8, 4, 0)).toBe(420)
  })

  it('keeps the offset with `auto` when the row is visible', () => {
    expect(getAlignedOffset(metrics, 'auto', 200, 0, 0, 400)).toBe(400)
  })

  it('keeps visible rows still when the viewport extends beyond the list', () => {
    const first = { offset: 0, size: 40 }
    const last = { offset: 960, size: 40 }
    expect(getAlignedOffset(first, 'auto', 600, 0, 0, -200, 1000)).toBe(-200)
    expect(getAlignedOffset(last, 'auto', 600, 0, 0, 500, 1000)).toBe(500)
  })

  it('aligns the nearer edge with `auto` when the row is hidden', () => {
    expect(getAlignedOffset(metrics, 'auto', 200, 0, 0, 0)).toBe(340)
    expect(getAlignedOffset(metrics, 'auto', 200, 0, 0, 900)).toBe(500)
    expect(getAlignedOffset(metrics, 'auto', 200, 10, 0, 495)).toBe(490)
  })

  it('clamps to the scrollable range', () => {
    expect(getAlignedOffset({ offset: 10, size: 10 }, 'end', 200, 0, 0, 0)).toBe(0)
    expect(getAlignedOffset({ offset: 990, size: 10 }, 'start', 200, 0, 0, 0, 1000)).toBe(800)
  })
})

describe('getAnchorCorrection', () => {
  function setup() {
    const ledger = new SizeLedger({ count: 10, estimate: () => 10 })
    return { ledger, anchor: { index: 5, offset: ledger.offsetOf(5) } }
  }

  it('moves by the growth of a row above the anchor', () => {
    const { ledger, anchor } = setup()
    ledger.set(2, 25)
    expect(getAnchorCorrection(ledger, anchor)).toBe(15)
  })

  it('does not move for the anchor itself or a row below it', () => {
    const { ledger, anchor } = setup()
    ledger.set(5, 40)
    ledger.set(8, 40)
    expect(getAnchorCorrection(ledger, anchor)).toBe(0)
  })

  it('does not move without an anchor', () => {
    expect(getAnchorCorrection(setup().ledger, null)).toBe(0)
  })
})

describe('diffEdges', () => {
  const keys = Array.from({ length: 100 }, (_, index) => `k${index}`)

  it('detects a prepend of 1 and of 50', () => {
    expect(diffEdges(keys, ['new', ...keys], 'k10')).toEqual({ type: 'prepend', count: 1 })
    const fifty = Array.from({ length: 50 }, (_, index) => `n${index}`)
    expect(diffEdges(keys, [...fifty, ...keys], 'k10')).toEqual({ type: 'prepend', count: 50 })
  })

  it('detects an append', () => {
    expect(diffEdges(keys, [...keys, 'a', 'b'], 'k10')).toEqual({ type: 'append', count: 2 })
  })

  it('treats a filter as a reset', () => {
    expect(
      diffEdges(
        keys,
        keys.filter((_, index) => index % 2 === 0),
        'k10',
      ),
    ).toEqual({ type: 'reset' })
  })

  it('treats a replaced collection as a reset', () => {
    expect(diffEdges(keys, ['x', 'y'], 'k10')).toEqual({ type: 'reset' })
    expect(diffEdges([], ['x'], null)).toEqual({ type: 'reset' })
  })
})

describe('getVirtualizerChangeScroll', () => {
  const prepend = { type: 'prepend', count: 20 } as const
  const append = { type: 'append', count: 2 } as const

  it.each([{ anchor: 'start' }, { anchor: 'end' }] as const)(
    'keeps the first visible row on a prepend under anchor="$anchor"',
    ({ anchor }) => {
      expect(
        getVirtualizerChangeScroll(prepend, { anchor, hasFirstVisible: true, wasAtEnd: false }),
      ).toBe('anchor')
    },
  )

  it('follows an append at the end only under anchor="end"', () => {
    expect(
      getVirtualizerChangeScroll(append, { anchor: 'end', hasFirstVisible: true, wasAtEnd: true }),
    ).toBe('end')
    expect(
      getVirtualizerChangeScroll(append, {
        anchor: 'start',
        hasFirstVisible: true,
        wasAtEnd: true,
      }),
    ).toBe(null)
    expect(
      getVirtualizerChangeScroll(append, { anchor: 'end', hasFirstVisible: true, wasAtEnd: false }),
    ).toBe(null)
  })

  it('writes nothing for a reset under anchor="start"', () => {
    expect(
      getVirtualizerChangeScroll(
        { type: 'reset' },
        { anchor: 'start', hasFirstVisible: true, wasAtEnd: true },
      ),
    ).toBe(null)
  })
})

describe('createEdgeTrigger', () => {
  it('fires once per arrival and again after leaving the threshold', () => {
    const trigger = createEdgeTrigger(10)
    expect(trigger.update(50)).toBe(false)
    expect(trigger.update(5)).toBe(true)
    expect(trigger.update(0)).toBe(false)
    expect(trigger.update(20)).toBe(false)
    expect(trigger.update(0)).toBe(true)
  })

  it('re-arms when the collection grows on its side', () => {
    const trigger = createEdgeTrigger(0)
    expect(trigger.update(0)).toBe(true)
    expect(trigger.update(0)).toBe(false)
    expect(trigger.update(0, true)).toBe(true)
  })
})

describe('getGridRows', () => {
  it('groups items into rows of `columns`', () => {
    const rows = getGridRows(10, 3)
    expect(rows.count).toBe(4)
    expect(rows.rowOf(7)).toBe(2)
    expect([rows.start(3), rows.end(3)]).toEqual([9, 10])
    expect([rows.start(1), rows.end(1)]).toEqual([3, 6])
    expect(getGridRows(0, 3).count).toBe(0)
  })
})

describe('toLogicalOffset', () => {
  it('reads LTR offsets as they are', () => {
    expect(toLogicalOffset(120, 1000, 200, false)).toBe(120)
    expect(fromLogicalOffset(120, false)).toBe(120)
  })

  it('negates RTL offsets and clamps to the scrollable range', () => {
    expect(toLogicalOffset(-120, 1000, 200, true)).toBe(120)
    expect(toLogicalOffset(-900, 1000, 200, true)).toBe(800)
    expect(toLogicalOffset(5, 1000, 200, true)).toBe(0)
    expect(fromLogicalOffset(120, true)).toBe(-120)
  })
})

describe('row ARIA', () => {
  it('writes the set position, the row index or nothing', () => {
    expect(getVirtualizerItemAria('set', 4, 100)).toEqual({
      'aria-posinset': 5,
      'aria-setsize': 100,
    })
    expect(getVirtualizerItemAria('row', 4, 100)).toEqual({ 'aria-rowindex': 5 })
    expect(getVirtualizerItemAria('none', 4, 100)).toEqual({})
  })

  it('takes the host’s mode first, then the prop, then the layout’s', () => {
    expect(resolveVirtualizerItemAria({ host: 'none', prop: 'set', layout: 'list' })).toBe('none')
    expect(resolveVirtualizerItemAria({ host: undefined, prop: 'none', layout: 'list' })).toBe(
      'none',
    )
    expect(resolveVirtualizerItemAria({ host: undefined, prop: undefined, layout: 'list' })).toBe(
      'set',
    )
    expect(resolveVirtualizerItemAria({ host: undefined, prop: undefined, layout: 'table' })).toBe(
      'row',
    )
    expect(resolveVirtualizerItemAria({ host: undefined, prop: undefined, layout: 'grid' })).toBe(
      'row',
    )
  })
})

describe('state and defaults', () => {
  it('maps the state to its attributes', () => {
    const state = getVirtualizerState({ empty: true, totalSize: 10, orientation: 'horizontal' })
    expect(virtualizerStateAttributes.empty!(state.empty)).toEqual({ 'data-empty': '' })
    expect(virtualizerStateAttributes.empty!(false)).toBe(null)
    expect(virtualizerStateAttributes.orientation!(state.orientation)).toEqual({
      'data-orientation': 'horizontal',
    })
    expect(virtualizerStateAttributes.totalSize!(state.totalSize)).toBe(null)
  })

  it('renders the initial rows from the start, from `initialIndex` or at the end', () => {
    expect(getInitialRange({ count: 100, initialItemCount: 15, anchor: 'start' })).toEqual({
      start: 0,
      end: 15,
    })
    expect(
      getInitialRange({ count: 100, initialItemCount: 15, anchor: 'start', initialIndex: 50 }),
    ).toEqual({ start: 50, end: 65 })
    expect(
      getInitialRange({ count: 100, initialItemCount: 15, anchor: 'start', initialIndex: 95 }),
    ).toEqual({ start: 85, end: 100 })
    expect(getInitialRange({ count: 100, initialItemCount: 15, anchor: 'end' })).toEqual({
      start: 85,
      end: 100,
    })
    expect(getInitialRange({ count: 4, initialItemCount: 15, anchor: 'start' })).toEqual({
      start: 0,
      end: 4,
    })
  })

  it('keeps one page size for every list', () => {
    expect(LIST_PAGE_SIZE).toBe(10)
    expect(LISTBOX_PAGE_SIZE).toBe(LIST_PAGE_SIZE)
  })
})
