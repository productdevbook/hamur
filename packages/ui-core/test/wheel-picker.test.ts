import { describe, expect, it } from 'vitest'
import {
  areWheelPickerItemsEqual,
  getNearestEnabledIndex,
  getWheelPickerColumnStyle,
  getWheelPickerIndex,
  getWheelPickerKeyTarget,
  getWheelPickerPageSize,
  getWheelPickerRestIndex,
  matchesWheelPickerLabel,
  pairWheelPickerLabels,
} from '../src/wheel-picker'

const none = () => false
const disabled =
  (...indices: number[]) =>
  (index: number) =>
    indices.includes(index)

describe('getNearestEnabledIndex', () => {
  it.each([
    { name: 'the index itself', index: 2, off: [], direction: 1 as const, expected: 2 },
    {
      name: 'the later of two on the way down',
      index: 2,
      off: [2],
      direction: 1 as const,
      expected: 3,
    },
    {
      name: 'the earlier of two on the way up',
      index: 2,
      off: [2],
      direction: -1 as const,
      expected: 1,
    },
    {
      name: 'the nearer one against the direction',
      index: 2,
      off: [2, 3],
      direction: 1 as const,
      expected: 1,
    },
    {
      name: 'the last one for an index past the end',
      index: 9,
      off: [],
      direction: 1 as const,
      expected: 4,
    },
    { name: 'none', index: 2, off: [0, 1, 2, 3, 4], direction: 1 as const, expected: null },
  ])('gives $name', ({ index, off, direction, expected }) => {
    expect(
      getNearestEnabledIndex({ index, count: 5, isDisabled: disabled(...off), direction }),
    ).toBe(expected)
  })
})

describe('getWheelPickerIndex', () => {
  const at = (
    value: unknown,
    items: unknown[],
    previous: number | null = null,
    off: number[] = [],
  ) => getWheelPickerIndex({ items, value, previous: () => previous, isDisabled: disabled(...off) })

  it('finds the value, a disabled one too', () => {
    expect(at('b', ['a', 'b', 'c'])).toBe(1)
    expect(at('b', ['a', 'b', 'c'], null, [1])).toBe(1)
  })

  it('starts at the first enabled item without a value', () => {
    expect(at(undefined, ['a', 'b', 'c'], 2, [0])).toBe(1)
  })

  it('keeps the position of a value the items lost, else takes the last item', () => {
    expect(at('x', ['a', 'b', 'c'], 1)).toBe(1)
    expect(at(31, [27, 28, 29], 30)).toBe(2)
    expect(at(31, [27, 28, 29], 30, [2])).toBe(1)
  })

  it('has no index without an enabled item', () => {
    expect(at('x', [])).toBe(-1)
    expect(at(undefined, ['a'], null, [0])).toBe(-1)
  })

  it('compares with `isItemEqualToValue`', () => {
    const items = [{ id: 1 }, { id: 2 }]
    const isItemEqualToValue = (a: any, b: any) => a?.id === b?.id
    const base = { items, value: { id: 2 }, previous: () => null, isDisabled: none }
    expect(getWheelPickerIndex(base)).toBe(0)
    expect(getWheelPickerIndex({ ...base, isItemEqualToValue })).toBe(1)
  })
})

describe('getWheelPickerRestIndex', () => {
  const tops = [0, 40.4, 80.8, 121.2]
  it('takes the nearest row, with fractions', () => {
    expect(getWheelPickerRestIndex({ tops, scrollTop: 60, from: 0, isDisabled: none })).toBe(1)
    expect(getWheelPickerRestIndex({ tops, scrollTop: 61, from: 0, isDisabled: none })).toBe(2)
    expect(getWheelPickerRestIndex({ tops, scrollTop: -30, from: 3, isDisabled: none })).toBe(0)
  })

  it('goes on past a disabled row the way the column moved', () => {
    const isDisabled = disabled(2)
    expect(getWheelPickerRestIndex({ tops, scrollTop: 81, from: 0, isDisabled })).toBe(3)
    expect(getWheelPickerRestIndex({ tops, scrollTop: 81, from: 3, isDisabled })).toBe(1)
  })

  it('leaves out rows that are not rendered', () => {
    const some = [null, 40, null, 120]
    expect(getWheelPickerRestIndex({ tops: some, scrollTop: 0, from: 3, isDisabled: none })).toBe(1)
    expect(getWheelPickerRestIndex({ tops: [null], scrollTop: 0, from: 0, isDisabled: none })).toBe(
      null,
    )
  })
})

describe('getWheelPickerKeyTarget', () => {
  const target = (key: string, from: number, off: number[] = []) =>
    getWheelPickerKeyTarget({ key, from, count: 10, pageSize: 4, isDisabled: disabled(...off) })

  it.each([
    { key: 'ArrowDown', from: 3, off: [], expected: 4 },
    { key: 'ArrowDown', from: 3, off: [4], expected: 5 },
    { key: 'ArrowUp', from: 3, off: [2], expected: 1 },
    { key: 'Home', from: 3, off: [0], expected: 1 },
    { key: 'End', from: 3, off: [9], expected: 8 },
    { key: 'PageDown', from: 1, off: [], expected: 5 },
    { key: 'PageDown', from: 8, off: [], expected: 9 },
    { key: 'PageDown', from: 1, off: [5], expected: 4 },
    { key: 'PageUp', from: 8, off: [], expected: 4 },
    { key: 'PageUp', from: 2, off: [], expected: 0 },
    { key: 'a', from: 2, off: [], expected: null },
  ])('$key from $from with $off disabled gives $expected', ({ key, from, off, expected }) => {
    expect(target(key, from, off)).toBe(expected)
  })

  it('never wraps, and a page never goes back', () => {
    expect(target('ArrowDown', 9) ?? 9).toBe(9)
    expect(target('ArrowUp', 0) ?? 0).toBe(0)
    expect(target('PageDown', 8, [9]) ?? 8).toBe(8)
    expect(target('PageDown', 9, [9])).toBe(null)
  })

  it('pages by one less than the rows in view', () => {
    expect(getWheelPickerPageSize(5)).toBe(4)
    expect(getWheelPickerPageSize(4.98)).toBe(4)
    expect(getWheelPickerPageSize(1)).toBe(1)
    expect(getWheelPickerPageSize(Number.NaN)).toBe(1)
  })
})

describe('matchesWheelPickerLabel', () => {
  it.each([
    { label: '05', typed: '5', expected: true },
    { label: '05', typed: '05', expected: true },
    { label: '50', typed: '5', expected: true },
    { label: '15', typed: '5', expected: false },
    { label: '00', typed: '0', expected: true },
    { label: 'March', typed: 'mar', expected: true },
    { label: 'March', typed: 'arc', expected: false },
  ])('$label for $typed: $expected', ({ label, typed, expected }) => {
    expect(matchesWheelPickerLabel(label, typed)).toBe(expected)
  })
})

describe('pairWheelPickerLabels', () => {
  it('names each column by the label before it, and by its place in a header row', () => {
    expect([...pairWheelPickerLabels(['label', 'unnamed', 'label', 'unnamed'])]).toEqual([
      [1, 0],
      [3, 2],
    ])
    expect([...pairWheelPickerLabels(['label', 'label', 'unnamed', 'unnamed'])]).toEqual([
      [2, 0],
      [3, 1],
    ])
  })

  it('gives no label to a named column nor to one before every label', () => {
    expect([...pairWheelPickerLabels(['named', 'label', 'unnamed'])]).toEqual([[2, 1]])
    expect([...pairWheelPickerLabels(['unnamed', 'label'])]).toEqual([])
  })
})

describe('areWheelPickerItemsEqual', () => {
  it('compares the items, not the array', () => {
    expect(areWheelPickerItemsEqual([1, 2], [1, 2])).toBe(true)
    expect(areWheelPickerItemsEqual([1, 2], [2, 1])).toBe(false)
    expect(areWheelPickerItemsEqual([1, 2], [1])).toBe(false)
  })
})

describe('getWheelPickerColumnStyle', () => {
  it('snaps at rest, not during a drag, and does not scroll while disabled', () => {
    const rest = getWheelPickerColumnStyle({ disabled: false, dragging: false })
    expect(rest.scrollSnapType).toBe('y mandatory')
    expect(rest.overflowY).toBe('auto')
    expect(getWheelPickerColumnStyle({ disabled: false, dragging: true }).scrollSnapType).toBe(
      'none',
    )
    expect(getWheelPickerColumnStyle({ disabled: true, dragging: false }).overflowY).toBe('hidden')
  })
})
