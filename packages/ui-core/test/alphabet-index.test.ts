import { describe, expect, it } from 'vitest'
import {
  getAlphabetIndexItemAt,
  getAlphabetIndexLabels,
  getAlphabetIndexSectionWarning,
  resolveAlphabetIndexItem,
} from '../src/alphabet-index'

describe('getAlphabetIndexItemAt', () => {
  const boxes = [
    { top: 100, height: 20 },
    { top: 120, height: 20 },
    { top: 150, height: 20 },
  ]

  it.each([
    { name: 'inside a letter', position: 125, index: 1 },
    { name: 'above the first letter', position: -40, index: 0 },
    { name: 'below the last letter', position: 900, index: 2 },
    { name: 'in a gap, nearer the letter before', position: 143, index: 1 },
    { name: 'in a gap, nearer the letter after', position: 148, index: 2 },
    { name: 'on the edge of two letters', position: 120, index: 0 },
  ])('finds the letter for a position $name', ({ position, index }) => {
    expect(getAlphabetIndexItemAt(position, boxes)).toBe(index)
  })

  it('leaves out a letter that is not laid out', () => {
    const hidden = [{ top: 0, height: 0 }, ...boxes]
    expect(getAlphabetIndexItemAt(0, hidden)).toBe(1)
  })

  it('finds none without a letter', () => {
    expect(getAlphabetIndexItemAt(10, [])).toBe(-1)
    expect(getAlphabetIndexItemAt(10, [{ top: 0, height: 0 }])).toBe(-1)
  })
})

describe('resolveAlphabetIndexItem', () => {
  const disabled = [true, false, true, true, false, true]

  it.each([
    { name: 'an enabled letter to itself', from: 1, to: 1 },
    { name: 'an empty letter to the next enabled one', from: 2, to: 4 },
    { name: 'an empty first letter to the next enabled one', from: 0, to: 1 },
    { name: 'an empty last letter to the previous enabled one', from: 5, to: 4 },
    { name: 'no letter to none', from: -1, to: -1 },
  ])('resolves $name', ({ from, to }) => {
    expect(resolveAlphabetIndexItem(from, disabled)).toBe(to)
  })

  it('resolves to none when every letter is empty', () => {
    expect(resolveAlphabetIndexItem(1, [true, true, true])).toBe(-1)
  })
})

describe('texts', () => {
  it('replaces the name of the list, and keeps the default for a missing one', () => {
    expect(getAlphabetIndexLabels(undefined).list).toBe('Alphabetical index')
    expect(getAlphabetIndexLabels({}).list).toBe('Alphabetical index')
    expect(getAlphabetIndexLabels({ list: 'Kişiler' }).list).toBe('Kişiler')
  })

  it('names the letter in the warning', () => {
    expect(getAlphabetIndexSectionWarning('Ж')).toContain('the Item "Ж"')
  })
})
