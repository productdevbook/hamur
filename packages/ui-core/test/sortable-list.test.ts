import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SORTABLE_LIST_LABELS,
  getSortableListAllowedProjection,
  getSortableListAllowedTarget,
  getSortableListAnnouncement,
  getSortableListColumns,
  getSortableListEdgeTarget,
  getSortableListKeyTarget,
  getSortableListMove,
  getSortableListMoveButtonTarget,
  getSortableListMoveLabel,
  getSortableListProjection,
  getSortableListScrollDelta,
  getSortableListTranslations,
  mergeSortableListDescribedBy,
} from '../src/sortable-list'

const ABCDE = ['a', 'b', 'c', 'd', 'e']
const notZero = ({ to }: { to: number }) => to !== 0
const notTwo = ({ to }: { to: number }) => to !== 2
const belowThree = ({ to }: { to: number }) => to < 3
const rows = (count: number, height = 40, gap = 0) =>
  Array.from({ length: count }, (_, index) => ({
    left: 0,
    top: index * (height + gap),
    width: 200,
    height,
  }))

describe('getSortableListMove', () => {
  it('puts the item at the final index both ways', () => {
    expect(getSortableListMove({ value: ABCDE, item: 'b', to: 3 })).toEqual([
      'a',
      'c',
      'd',
      'b',
      'e',
    ])
    expect(getSortableListMove({ value: ABCDE, item: 'd', to: 0 })).toEqual([
      'd',
      'a',
      'b',
      'c',
      'e',
    ])
    expect(getSortableListMove({ value: ABCDE, item: 'a', to: 4 })).toEqual([
      'b',
      'c',
      'd',
      'e',
      'a',
    ])
  })

  it('returns null when nothing changes or the item is not in the value', () => {
    expect(getSortableListMove({ value: ABCDE, item: 'b', to: 1 })).toBeNull()
    expect(getSortableListMove({ value: ABCDE, item: 'z', to: 1 })).toBeNull()
    expect(getSortableListMove({ value: ABCDE, item: 'b', to: 5 })).toBeNull()
  })

  it('finds the item with the comparer', () => {
    const value = [{ id: 1 }, { id: 2 }, { id: 3 }]
    expect(
      getSortableListMove({
        value,
        item: { id: 3 },
        to: 0,
        comparer: (a: any, b: any) => a.id === b.id,
      }),
    ).toEqual([{ id: 3 }, { id: 1 }, { id: 2 }])
  })
})

describe('canMove targets', () => {
  it('steps over refused places and stops at an end', () => {
    const canMove = notTwo
    expect(
      getSortableListAllowedTarget({ value: ABCDE, item: 'b', from: 1, step: 1, canMove }),
    ).toBe(3)
    expect(
      getSortableListAllowedTarget({
        value: ABCDE,
        item: 'b',
        from: 1,
        step: -1,
        canMove: notZero,
      }),
    ).toBeNull()
  })

  it('always allows the starting place', () => {
    expect(
      getSortableListAllowedTarget({
        value: ABCDE,
        item: 'c',
        from: 2,
        at: 3,
        step: -1,
        canMove: () => false,
      }),
    ).toBe(2)
  })

  it('takes the first and last allowed places for Home and End', () => {
    const args = { value: ABCDE, item: 'c', from: 2, canMove: notZero }
    expect(getSortableListEdgeTarget({ ...args, edge: 'start' })).toBe(1)
    expect(getSortableListEdgeTarget({ ...args, edge: 'end' })).toBe(4)
  })

  it('steps a refused projection back toward the start', () => {
    const canMove = belowThree
    expect(
      getSortableListAllowedProjection({ value: ABCDE, item: 'a', from: 0, to: 4, canMove }),
    ).toBe(2)
    expect(
      getSortableListAllowedProjection({ value: ABCDE, item: 'e', from: 4, to: 9, canMove }),
    ).toBe(4)
  })

  it('makes a MoveButton inapplicable at an end, outside the value, or when every target is refused', () => {
    const args = { value: ABCDE, canMove: undefined }
    expect(getSortableListMoveButtonTarget({ ...args, item: 'a', from: 0, to: 'previous' })).toBe(
      null,
    )
    expect(getSortableListMoveButtonTarget({ ...args, item: 'a', from: 0, to: 'first' })).toBe(null)
    expect(getSortableListMoveButtonTarget({ ...args, item: 'a', from: 0, to: 'last' })).toBe(4)
    expect(getSortableListMoveButtonTarget({ ...args, item: 'z', from: -1, to: 'next' })).toBe(null)
    expect(
      getSortableListMoveButtonTarget({
        value: ABCDE,
        item: 'b',
        from: 1,
        to: 'previous',
        canMove: notZero,
      }),
    ).toBe(null)
  })
})

describe('getSortableListKeyTarget', () => {
  it.each([
    { orientation: 'vertical' as const, key: 'ArrowDown', expected: 1 },
    { orientation: 'vertical' as const, key: 'ArrowRight', expected: null },
    { orientation: 'horizontal' as const, key: 'ArrowUp', expected: null },
    { orientation: 'horizontal' as const, key: 'ArrowRight', expected: 1 },
    { orientation: 'grid' as const, key: 'ArrowDown', expected: 3 },
    { orientation: 'grid' as const, key: 'ArrowUp', expected: -3 },
    { orientation: 'grid' as const, key: 'Home', expected: 'start' },
    { orientation: 'vertical' as const, key: 'End', expected: 'end' },
  ])('$orientation $key gives $expected', ({ orientation, key, expected }) => {
    expect(getSortableListKeyTarget({ key, orientation, direction: 'ltr', columns: 3 })).toBe(
      expected,
    )
  })

  it('reverses Left and Right in RTL', () => {
    const args = { orientation: 'horizontal' as const, direction: 'rtl' as const, columns: 1 }
    expect(getSortableListKeyTarget({ ...args, key: 'ArrowRight' })).toBe(-1)
    expect(getSortableListKeyTarget({ ...args, key: 'ArrowLeft' })).toBe(1)
  })
})

describe('geometry', () => {
  it('counts the columns of the first row', () => {
    const grid = Array.from({ length: 7 }, (_, index) => ({
      left: (index % 3) * 50,
      top: Math.floor(index / 3) * 50,
      width: 50,
      height: 50,
    }))
    expect(getSortableListColumns(grid)).toBe(3)
    expect(getSortableListColumns(rows(4))).toBe(1)
    expect(getSortableListColumns([])).toBe(1)
  })

  it('projects a list by the slot centres the moving centre has passed', () => {
    const slots = rows(5)
    const args = { slots, from: 0, orientation: 'vertical' as const, direction: 'ltr' as const }
    expect(getSortableListProjection({ ...args, delta: { x: 0, y: 19 } })).toBe(0)
    expect(getSortableListProjection({ ...args, delta: { x: 0, y: 41 } })).toBe(1)
    expect(getSortableListProjection({ ...args, delta: { x: 0, y: 500 } })).toBe(4)
  })

  it('projects a horizontal list in RTL along the reversed axis', () => {
    const slots = Array.from({ length: 3 }, (_, index) => ({
      left: 200 - index * 100,
      top: 0,
      width: 100,
      height: 40,
    }))
    const args = { slots, from: 0, orientation: 'horizontal' as const, direction: 'rtl' as const }
    expect(getSortableListProjection({ ...args, delta: { x: -110, y: 0 } })).toBe(1)
    expect(getSortableListProjection({ ...args, delta: { x: 110, y: 0 } })).toBe(0)
  })

  it('projects a grid to the nearest slot', () => {
    const grid = Array.from({ length: 6 }, (_, index) => ({
      left: (index % 3) * 50,
      top: Math.floor(index / 3) * 50,
      width: 50,
      height: 50,
    }))
    expect(
      getSortableListProjection({
        slots: grid,
        from: 0,
        delta: { x: 52, y: 48 },
        orientation: 'grid',
        direction: 'ltr',
      }),
    ).toBe(4)
  })

  it('shifts the displaced items by the moving extent plus its gap', () => {
    const slots = [
      { left: 0, top: 0, width: 100, height: 60 },
      { left: 0, top: 68, width: 100, height: 40 },
      { left: 0, top: 116, width: 100, height: 40 },
    ]
    const result = getSortableListTranslations({
      slots,
      from: 0,
      to: 2,
      orientation: 'vertical',
      direction: 'ltr',
    })
    expect(result).toEqual([
      { x: 0, y: 96 },
      { x: 0, y: -68 },
      { x: 0, y: -68 },
    ])
  })

  it('gives no translation when the item stays', () => {
    expect(
      getSortableListTranslations({
        slots: rows(3),
        from: 1,
        to: 1,
        orientation: 'vertical',
        direction: 'ltr',
      }),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ])
  })

  it('scrolls a box into its container, the start winning when it does not fit', () => {
    const container = { left: 0, top: 100, width: 200, height: 100 }
    expect(
      getSortableListScrollDelta({ left: 0, top: 150, width: 10, height: 40 }, container),
    ).toEqual({ x: 0, y: 0 })
    expect(
      getSortableListScrollDelta({ left: 0, top: 180, width: 10, height: 40 }, container),
    ).toEqual({ x: 0, y: 20 })
    expect(
      getSortableListScrollDelta({ left: 0, top: 80, width: 10, height: 40 }, container),
    ).toEqual({ x: 0, y: -20 })
    expect(
      getSortableListScrollDelta({ left: 0, top: 120, width: 10, height: 300 }, container),
    ).toEqual({ x: 0, y: 20 })
  })
})

describe('labels', () => {
  const labels = DEFAULT_SORTABLE_LIST_LABELS

  it('names a MoveButton by orientation and direction', () => {
    expect(getSortableListMoveLabel('previous', 'vertical', 'ltr', labels, 'Apples')).toBe(
      'Move Apples up',
    )
    expect(getSortableListMoveLabel('next', 'horizontal', 'ltr', labels, 'Apples')).toBe(
      'Move Apples right',
    )
    expect(getSortableListMoveLabel('next', 'horizontal', 'rtl', labels, 'Apples')).toBe(
      'Move Apples left',
    )
    expect(getSortableListMoveLabel('last', 'grid', 'ltr', labels, 'Apples')).toBe(
      'Move Apples to end',
    )
  })

  it('fills the announcement placeholders', () => {
    expect(
      getSortableListAnnouncement('dropped', labels, { name: 'Apples', position: 2, count: 5 }),
    ).toBe('Apples dropped, position 2 of 5')
  })

  it('puts the app’s description before the instructions', () => {
    expect(mergeSortableListDescribedBy('help', 'r-instructions')).toBe('help r-instructions')
    expect(mergeSortableListDescribedBy(undefined, 'r-instructions')).toBe('r-instructions')
    expect(mergeSortableListDescribedBy(' ', undefined)).toBeUndefined()
  })
})
