import { describe, expect, it } from 'vitest'
import {
  HORIZONTAL_LIST_KEYS,
  VERTICAL_LIST_KEYS,
  getListKeyTarget,
  isListKey,
} from '../src/list-keys'

const AXES = { vertical: VERTICAL_LIST_KEYS, horizontal: HORIZONTAL_LIST_KEYS }

describe('getListKeyTarget', () => {
  it.each([
    { axis: 'vertical', key: 'ArrowDown', index: 0, expected: 1 },
    { axis: 'vertical', key: 'ArrowUp', index: 1, expected: 0 },
    { axis: 'vertical', key: 'ArrowDown', index: 2, expected: null },
    { axis: 'vertical', key: 'ArrowUp', index: 0, expected: null },
    { axis: 'vertical', key: 'ArrowRight', index: 0, expected: null },
    { axis: 'vertical', key: 'Home', index: 2, expected: 0 },
    { axis: 'vertical', key: 'End', index: 0, expected: 2 },
    { axis: 'vertical', key: 'End', index: 2, expected: null },
    { axis: 'vertical', key: 'ArrowUp', index: -1, expected: 0 },
    { axis: 'horizontal', key: 'ArrowRight', index: 1, expected: 2 },
    { axis: 'horizontal', key: 'ArrowLeft', index: 1, expected: 0 },
    { axis: 'horizontal', key: 'ArrowRight', index: 2, expected: null },
    { axis: 'horizontal', key: 'ArrowDown', index: 0, expected: null },
    { axis: 'horizontal', rtl: true, key: 'ArrowRight', index: 1, expected: 0 },
    { axis: 'horizontal', rtl: true, key: 'ArrowLeft', index: 1, expected: 2 },
    { axis: 'horizontal', rtl: true, key: 'ArrowLeft', index: 2, expected: null },
    { axis: 'vertical', key: 'a', index: 1, expected: null },
  ] as const)(
    '$axis (rtl $rtl): $key from $index goes to $expected',
    ({ axis, key, index, expected, ...rest }) => {
      const rtl = 'rtl' in rest && rest.rtl
      expect(getListKeyTarget(key, index, 3, AXES[axis], rtl)).toBe(expected)
    },
  )

  it.each(['ArrowDown', 'ArrowUp', 'Home', 'End'])('moves nowhere in an empty list: %s', (key) => {
    expect(getListKeyTarget(key, -1, 0, VERTICAL_LIST_KEYS)).toBe(null)
  })
})

describe('isListKey', () => {
  it.each([
    { key: 'ArrowDown', vertical: true, horizontal: false },
    { key: 'ArrowLeft', vertical: false, horizontal: true },
    { key: 'Home', vertical: true, horizontal: true },
    { key: 'Enter', vertical: false, horizontal: false },
  ])('$key: vertical $vertical, horizontal $horizontal', ({ key, vertical, horizontal }) => {
    expect(isListKey(key, VERTICAL_LIST_KEYS)).toBe(vertical)
    expect(isListKey(key, HORIZONTAL_LIST_KEYS)).toBe(horizontal)
  })
})
