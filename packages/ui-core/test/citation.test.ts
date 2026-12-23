import { describe, expect, it } from 'vitest'
import {
  formatCitationLabel,
  formatCitationNumbers,
  getCitationEntryId,
  getCitationLabels,
  getCitationLetter,
  getCitationNumber,
  getCitationPage,
  getCitationReferenceIndex,
  getCitationUnknownSourceWarning,
  getCitedSources,
  orderSources,
} from '../src/citation'

const source = (id: string) => ({ id, title: id.toUpperCase() })
const SOURCES = ['a', 'b', 'c', 'd'].map(source)
const ids = (sources: { id: string }[]) => sources.map((each) => each.id)

describe('getCitationNumber', () => {
  it('counts from 1 in the order of the sources', () => {
    expect(SOURCES.map((each) => getCitationNumber(SOURCES, each.id))).toEqual([1, 2, 3, 4])
  })

  it('keeps every number when sources are appended', () => {
    const more = [...SOURCES, source('e')]
    expect(SOURCES.map((each) => getCitationNumber(more, each.id))).toEqual([1, 2, 3, 4])
    expect(getCitationNumber(more, 'e')).toBe(5)
  })

  it('is undefined for an unknown id', () => {
    expect(getCitationNumber(SOURCES, 'x')).toBe(undefined)
  })
})

describe('getCitedSources', () => {
  it.each([
    { name: 'one id', given: 'b', expected: ['b'] },
    { name: 'several ids, by number', given: ['d', 'a'], expected: ['a', 'd'] },
    { name: 'a repeated id once', given: ['b', 'b'], expected: ['b'] },
    { name: 'no unknown id', given: ['x', 'c'], expected: ['c'] },
    { name: 'nothing for unknown ids', given: 'x', expected: [] },
  ])('gives $name', ({ given, expected }) => {
    expect(ids(getCitedSources(SOURCES, given))).toEqual(expected)
  })

  it('keeps the first of two sources with one id', () => {
    const first = { id: 'a', title: 'First' }
    expect(getCitedSources([first, { id: 'a', title: 'Second' }], 'a')).toEqual([first])
  })
})

describe('orderSources', () => {
  it('orders by first appearance and puts uncited sources last', () => {
    expect(ids(orderSources(SOURCES, ['c', ['a', 'c'], 'x']))).toEqual(['c', 'a', 'b', 'd'])
  })
})

describe('formatCitationNumbers', () => {
  it.each([
    { numbers: [2], text: '2' },
    { numbers: [4, 1], text: '1, 4' },
    { numbers: [1, 2], text: '1, 2' },
    { numbers: [3, 1, 2], text: '1–3' },
    { numbers: [1, 2, 3, 5, 7, 8, 9, 10], text: '1–3, 5, 7–10' },
    { numbers: [2, 2, 2], text: '2' },
    { numbers: [], text: '' },
  ])('writes $numbers as "$text"', ({ numbers, text }) => {
    expect(formatCitationNumbers(numbers)).toBe(text)
  })
})

describe('getCitationLetter', () => {
  it.each([
    { position: 1, letter: 'a' },
    { position: 26, letter: 'z' },
    { position: 27, letter: 'aa' },
    { position: 52, letter: 'az' },
    { position: 53, letter: 'ba' },
    { position: 703, letter: 'aaa' },
  ])('gives $letter for $position', ({ position, letter }) => {
    expect(getCitationLetter(position)).toBe(letter)
  })
})

describe('getCitationReferenceIndex', () => {
  const index = getCitationReferenceIndex('r', SOURCES, ['a', ['b', 'a'], 'x', 'b', 'a'])

  it('names each marker after its lowest number and its place among those', () => {
    expect(index.markers.get('a')).toEqual(['r-ref-1-1', 'r-ref-1-2', 'r-ref-1-3'])
    expect(index.markers.get('b')).toEqual(['r-ref-1-2', 'r-ref-2-1'])
    expect(index.markers.has('x')).toBe(false)
  })

  it('keeps the id a reference names, which still takes its place in the count', () => {
    const own = getCitationReferenceIndex('r', SOURCES, [{ sources: ['a', 'b'], id: 'claim' }, 'a'])
    expect(own.markers.get('a')).toEqual(['claim', 'r-ref-1-2'])
    expect(own.markers.get('b')).toEqual(['claim'])
  })

  it('counts the markers of each lowest number', () => {
    expect([...index.counts]).toEqual([
      [1, 3],
      [2, 1],
    ])
  })

  it('shares no id between two roots, or with the entries', () => {
    const other = getCitationReferenceIndex('s', SOURCES, ['a', 'b'])
    const all = [
      ...new Set([...index.markers.values()].flat()),
      ...[...other.markers.values()].flat(),
      getCitationEntryId('r', 1),
      getCitationEntryId('s', 1),
    ]
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('getCitationPage', () => {
  it.each([
    { name: 'the next page', index: 0, step: 1, page: 1 },
    { name: 'the previous page', index: 2, step: -1, page: 1 },
    { name: 'the last page past the end', index: 2, step: 1, page: 2 },
    { name: 'the first page before the start', index: 0, step: -1, page: 0 },
  ])('gives $name', ({ index, step, page }) => {
    expect(getCitationPage(index, 3, step)).toBe(page)
  })

  it('stays at 0 with no pages', () => {
    expect(getCitationPage(0, 0, 1)).toBe(0)
  })
})

describe('labels', () => {
  it('keeps the defaults of the labels left out or undefined', () => {
    const labels = getCitationLabels({ note: 'Footnote {number}', next: undefined })
    expect(labels.note).toBe('Footnote {number}')
    expect(labels.next).toBe('Next source')
  })

  it('does not replace a placeholder a title brings', () => {
    expect(formatCitationLabel('{number}: {title} {other}', { number: 1, title: '{number}' })).toBe(
      '1: {number} {other}',
    )
  })
})

it('names the unknown id in the warning', () => {
  expect(getCitationUnknownSourceWarning('x')).toContain('"x"')
})
