import { describe, expect, it } from 'vitest'
import * as REASONS from '../src/reasons'
import {
  getSearchHighlightAnnouncement,
  getSearchHighlightCountText,
  getSearchHighlightNearest,
  getSearchHighlightOrdinal,
  getSearchHighlightResultsText,
  getSearchHighlightStep,
  isSearchHighlightQuery,
} from '../src/search-highlight'

describe('search highlight', () => {
  it('has the reasons of a change the reader did not ask for', () => {
    expect([REASONS.query, REASONS.content]).toEqual(['query', 'content'])
  })

  it.each([
    { query: '', minLength: 1, searched: false },
    { query: '  ', minLength: 1, searched: false },
    { query: 'a', minLength: 1, searched: true },
    { query: 'a', minLength: 0, searched: true },
    { query: '', minLength: 0, searched: false },
    { query: 'ab ', minLength: 3, searched: false },
    { query: 'abc', minLength: 3, searched: true },
    { query: '\u{1F600}', minLength: 2, searched: false },
  ])('searches "$query" with minLength $minLength: $searched', ({ query, minLength, searched }) => {
    expect(isSearchHighlightQuery(query, minLength)).toBe(searched)
  })

  it.each([
    { index: 0, direction: 1 as const, loop: true, next: 1 },
    { index: 2, direction: 1 as const, loop: true, next: 0 },
    { index: 2, direction: 1 as const, loop: false, next: -1 },
    { index: 0, direction: -1 as const, loop: true, next: 2 },
    { index: 0, direction: -1 as const, loop: false, next: -1 },
    { index: -1, direction: 1 as const, loop: false, next: 0 },
    { index: -1, direction: -1 as const, loop: false, next: 2 },
  ])('steps $direction from $index of 3 (loop $loop) to $next', (row) => {
    expect(getSearchHighlightStep(row.index, 3, row.direction, row.loop)).toBe(row.next)
  })

  it('has no step without matches', () => {
    expect(getSearchHighlightStep(-1, 0, 1, true)).toBe(-1)
  })

  it('steps on to the match that is still folded, and back past it', () => {
    expect(getSearchHighlightStep(1, 3, 1, true, true)).toBe(1)
    expect(getSearchHighlightStep(2, 3, 1, false, true)).toBe(2)
    expect(getSearchHighlightStep(1, 3, -1, true, true)).toBe(0)
  })

  it('finds the nearest match after a place, else the last', () => {
    const at = (place: number) => getSearchHighlightNearest([2, 5, 9], (match) => match >= place)
    expect([at(0), at(2), at(3), at(9), at(10)]).toEqual([0, 0, 1, 2, 2])
    expect(getSearchHighlightNearest([], () => true)).toBe(-1)
  })

  it('takes the same match of a row, or the nearest when the row renders fewer', () => {
    expect(getSearchHighlightOrdinal(1, 3)).toBe(1)
    expect(getSearchHighlightOrdinal(2, 2)).toBe(1)
    expect(getSearchHighlightOrdinal(0, 0)).toBe(-1)
  })

  it('writes the position', () => {
    const position = { index: 2, count: 12, limited: false }
    expect(getSearchHighlightCountText(undefined, position)).toBe('3/12')
    expect(getSearchHighlightCountText(undefined, { index: 0, count: 1000, limited: true })).toBe(
      '1/1000+',
    )
    expect(getSearchHighlightCountText(undefined, { index: -1, count: 0, limited: false })).toBe(
      'No results',
    )
    expect(getSearchHighlightCountText({ count: '{current} von {total}' }, position)).toBe(
      '3 von 12',
    )
  })

  it('chooses the form of the results', () => {
    const text = (count: number, limited = false) =>
      getSearchHighlightResultsText(undefined, { count, limited })
    expect([text(0), text(1), text(2), text(1000, true)]).toEqual([
      'No results',
      '1 result',
      '2 results',
      '1000+ results',
    ])
    expect(getSearchHighlightResultsText({ results: '' }, { count: 2, limited: false })).toBe('')
  })

  it('announces the position with the text around it', () => {
    const position = { index: 2, count: 12, limited: false }
    expect(getSearchHighlightAnnouncement(undefined, position, 'costs {total} now')).toBe(
      '3 of 12: costs {total} now',
    )
    expect(getSearchHighlightAnnouncement({ announcement: '' }, position, 'x')).toBe('')
    expect(
      getSearchHighlightAnnouncement(
        { announcement: (current, total, context) => `${context} ${current} ${total}` },
        position,
        'x',
      ),
    ).toBe('x 3 12')
  })
})
