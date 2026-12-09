import { describe, expect, it } from 'vitest'
import { getListMoveByOne, getListMoveToIndex, getListPosition } from '../src/list-reorder'

const byId = (a: { id: number }, b: { id: number }) => a.id === b.id

describe('getListMoveByOne', () => {
  it('moves one item one place each way', () => {
    expect(
      getListMoveByOne({ value: ['a', 'b', 'c'], moving: ['b'], direction: 'previous' }),
    ).toEqual(['b', 'a', 'c'])
    expect(getListMoveByOne({ value: ['a', 'b', 'c'], moving: ['b'], direction: 'next' })).toEqual([
      'a',
      'c',
      'b',
    ])
  })

  it('moves a block as one', () => {
    expect(
      getListMoveByOne({ value: ['x', 'a', 'b', 'y'], moving: ['a', 'b'], direction: 'previous' }),
    ).toEqual(['a', 'b', 'x', 'y'])
    expect(
      getListMoveByOne({ value: ['x', 'a', 'b', 'y'], moving: ['a', 'b'], direction: 'next' }),
    ).toEqual(['x', 'y', 'a', 'b'])
  })

  it('keeps the gap between non-adjacent items', () => {
    expect(
      getListMoveByOne({ value: ['x', 'a', 'y', 'b'], moving: ['a', 'b'], direction: 'previous' }),
    ).toEqual(['a', 'x', 'b', 'y'])
  })

  it('leaves an item at the edge in place and moves the others', () => {
    expect(
      getListMoveByOne({ value: ['a', 'x', 'b'], moving: ['a', 'b'], direction: 'previous' }),
    ).toEqual(['a', 'b', 'x'])
  })

  it('returns null when nothing moves', () => {
    expect(
      getListMoveByOne({ value: ['a', 'b', 'c'], moving: ['a'], direction: 'previous' }),
    ).toBeNull()
    expect(
      getListMoveByOne({ value: ['a', 'b'], moving: ['a', 'b'], direction: 'next' }),
    ).toBeNull()
    expect(getListMoveByOne({ value: ['a', 'b'], moving: [], direction: 'next' })).toBeNull()
  })

  it('compares with the given comparer', () => {
    const value = [{ id: 1 }, { id: 2 }]
    expect(
      getListMoveByOne({ value, moving: [{ id: 2 }], direction: 'previous', comparer: byId }),
    ).toEqual([{ id: 2 }, { id: 1 }])
  })
})

describe('getListMoveToIndex', () => {
  it('moves items of the list before the item at the index', () => {
    expect(getListMoveToIndex({ value: ['a', 'b', 'c', 'd'], moving: ['a'], index: 3 })).toEqual([
      'b',
      'c',
      'a',
      'd',
    ])
    expect(getListMoveToIndex({ value: ['a', 'b', 'c'], moving: ['c'], index: 0 })).toEqual([
      'c',
      'a',
      'b',
    ])
  })

  it('inserts items that are not in the list, in their given order', () => {
    expect(getListMoveToIndex({ value: ['a', 'b'], moving: ['y', 'x'], index: 1 })).toEqual([
      'a',
      'y',
      'x',
      'b',
    ])
  })

  it('clamps the index to the ends', () => {
    expect(getListMoveToIndex({ value: ['a', 'b'], moving: ['x'], index: 9 })).toEqual([
      'a',
      'b',
      'x',
    ])
    expect(getListMoveToIndex({ value: ['a', 'b'], moving: ['x'], index: -2 })).toEqual([
      'x',
      'a',
      'b',
    ])
  })
})

describe('getListPosition', () => {
  it('is 1-based, 0 when absent', () => {
    expect(getListPosition(['a', 'b'], 'b')).toBe(2)
    expect(getListPosition(['a', 'b'], 'z')).toBe(0)
    expect(getListPosition([{ id: 1 }], { id: 1 }, byId)).toBe(1)
  })
})
