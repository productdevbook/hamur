import { describe, expect, it, vi } from 'vitest'
import { TEXT_BREAK, findTextMatches, getTextMatchContext } from '../src/text-match'
import type { TextMatchOptions } from '../src/text-match'

const found = (text: string, query: string, options?: TextMatchOptions) =>
  findTextMatches(text, query, options).map(([start, end]) => text.slice(start, end))

describe('findTextMatches', () => {
  it('gives the offsets of each match, in order', () => {
    expect(findTextMatches('one two one', 'one')).toEqual([
      [0, 3],
      [8, 11],
    ])
    expect(findTextMatches('one', 'two')).toEqual([])
    expect(findTextMatches('one', '')).toEqual([])
  })

  it('does not overlap matches', () => {
    expect(findTextMatches('aaaa', 'aa')).toEqual([
      [0, 2],
      [2, 4],
    ])
    expect(findTextMatches('aaaaa', 'aa')).toHaveLength(2)
  })

  it('folds case unless it counts', () => {
    expect(found('Error ERROR error', 'error')).toEqual(['Error', 'ERROR', 'error'])
    expect(found('Error ERROR error', 'error', { caseSensitive: true })).toEqual(['error'])
    expect(found('ΟΔΟΣ οδος', 'οδος')).toEqual(['ΟΔΟΣ', 'οδος'])
  })

  it.each([
    { name: 'composed text', text: 'a caf\u00e9 b', offsets: [2, 6] },
    { name: 'decomposed text', text: 'a cafe\u0301 b', offsets: [2, 7] },
  ])('finds an accent in $name, with offsets of the original', ({ text, offsets }) => {
    for (const query of ['cafe', 'caf\u00e9', 'cafe\u0301']) {
      expect(findTextMatches(text, query)).toEqual([offsets])
    }
    expect(findTextMatches(text, 'cafe', { accentSensitive: true })).toEqual([])
    expect(findTextMatches(text, 'caf\u00e9', { accentSensitive: true })).toEqual([offsets])
    expect(findTextMatches(text, 'cafe\u0301', { accentSensitive: true })).toEqual([offsets])
  })

  it('keeps the offsets after a letter that folds to more units', () => {
    expect(findTextMatches('\u0130\u0130 van', 'van')).toEqual([[3, 6]])
    expect(findTextMatches('\u1e69\u1e69 van', 'van', { accentSensitive: true })).toEqual([[3, 6]])
  })

  it('folds the Turkish letters with and without the locale', () => {
    const text = '\u0130STANBUL ISPARTA \u0131s\u0131'
    expect(found(text, 'istanbul')).toEqual(['\u0130STANBUL'])
    expect(found(text, 'isparta')).toEqual(['ISPARTA'])
    expect(found(text, 'istanbul', { locale: 'tr' })).toEqual(['\u0130STANBUL'])
    expect(found(text, 'isparta', { locale: 'tr' })).toEqual([])
    expect(found(text, '\u0131sparta', { locale: 'tr' })).toEqual(['ISPARTA'])
    expect(found(text, 'IS', { locale: 'tr' })).toEqual(['IS', '\u0131s'])
  })

  it('does not throw on a locale that is not one', () => {
    expect(found('One', 'one', { locale: 'not a locale', wholeWord: true })).toEqual(['One'])
  })

  it('keeps the marks that make another letter', () => {
    expect(found('\u0915\u093f', '\u0915\u093e')).toEqual([])
    expect(found('\u0915\u093f', '\u0915')).toEqual([])
    expect(found('\u304c', '\u304b')).toEqual([])
    expect(found('\ud55c', '\ud558')).toEqual([])
  })

  it('passes the points of Arabic and Hebrew', () => {
    expect(found('\u0643\u0650\u062a\u0627\u0628', '\u0643\u062a\u0627\u0628')).toHaveLength(1)
    expect(
      found('\u05e9\u05c1\u05b8\u05dc\u05d5\u05b9\u05dd', '\u05e9\u05dc\u05d5\u05dd'),
    ).toHaveLength(1)
  })

  it('never splits an emoji', () => {
    const family = '\u{1F468}\u200d\u{1F469}\u200d\u{1F467}'
    expect(findTextMatches(`x${family}y`, family)).toEqual([[1, 1 + family.length]])
    expect(findTextMatches(`x${family}y`, '\u{1F468}')).toEqual([])
    expect(findTextMatches(`x${family}y`, '\u{1F467}')).toEqual([])
    expect(findTextMatches('\u{1F600}a\u{1F600}', '\u{1F600}')).toEqual([
      [0, 2],
      [3, 5],
    ])
    expect(findTextMatches('\u{1F600}', '\ud83d')).toEqual([])
    expect(findTextMatches('\u2764\ufe0f!', '\u2764')).toEqual([[0, 2]])
  })

  it('reads a run of whitespace as one space, and passes a soft hyphen', () => {
    expect(findTextMatches('foo\n   bar', 'foo bar')).toEqual([[0, 10]])
    expect(findTextMatches('ex\u00adample', 'example')).toEqual([[0, 8]])
  })

  it('does not match across a break', () => {
    expect(found(`foo${TEXT_BREAK}bar`, 'foobar')).toEqual([])
    expect(found(`foo ${TEXT_BREAK} bar`, 'foo bar')).toEqual([])
    expect(found(`foo${TEXT_BREAK}bar`, 'bar')).toEqual(['bar'])
  })

  it('finds only whole words', () => {
    const text = 'cat concat cat, cats'
    expect(findTextMatches(text, 'cat')).toHaveLength(4)
    expect(findTextMatches(text, 'cat', { wholeWord: true })).toEqual([
      [0, 3],
      [11, 14],
    ])
    expect(found('foo bar', 'foo bar', { wholeWord: true })).toEqual(['foo bar'])
  })

  it('knows the words of a script without spaces', () => {
    const text = '\u6211\u4eec\u5728\u5317\u4eac'
    expect(findTextMatches(text, '\u5317\u4eac', { wholeWord: true, locale: 'zh' })).toEqual([
      [3, 5],
    ])
    expect(findTextMatches(text, '\u4eac', { wholeWord: true, locale: 'zh' })).toEqual([])
    expect(findTextMatches(text, '\u4eac')).toHaveLength(1)
  })

  it('finds words without Intl.Segmenter', () => {
    vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined })
    try {
      expect(findTextMatches('cat concat', 'cat', { wholeWord: true })).toEqual([[0, 3]])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('reads no more blocks than the limit needs', () => {
    const normalize = vi.spyOn(String.prototype, 'normalize')
    try {
      const text = Array.from({ length: 100 }, (_, index) =>
        String.fromCharCode(0x4e00 + index, 0x61),
      ).join(TEXT_BREAK)
      expect(findTextMatches(text, 'a', { limit: 3 })).toHaveLength(3)
      expect(normalize.mock.calls.length).toBeLessThan(20)
    } finally {
      normalize.mockRestore()
    }
  })

  it('stops at the limit', () => {
    expect(findTextMatches('a'.repeat(50), 'a', { limit: 3 })).toHaveLength(3)
    expect(findTextMatches('aa', 'a', { limit: 0 })).toEqual([])
  })
})

describe('getTextMatchContext', () => {
  it('gives short text whole', () => {
    expect(getTextMatchContext('the  cat\n sat', [5, 8])).toBe('the cat sat')
    expect(getTextMatchContext('cat', [0, 3])).toBe('cat')
  })

  it('cuts long text between words', () => {
    const text = 'aaaa bbbb cccc MATCH dddd eeee ffff'
    expect(getTextMatchContext(text, [15, 20], 10)).toBe('bbbb cccc MATCH dddd eeee')
    expect(getTextMatchContext(text, [15, 20], 8)).toBe('cccc MATCH dddd')
  })

  it('cuts text without spaces at the length, not inside a pair', () => {
    expect(getTextMatchContext(`${'a'.repeat(20)}X${'b'.repeat(20)}`, [20, 21], 3)).toBe('aaaXbbb')
    const text = '\u{1F600}\u{1F600}X\u{1F600}\u{1F600}'
    expect(getTextMatchContext(text, [4, 5], 3)).toBe('\u{1F600}X\u{1F600}')
  })

  it('stays in the block', () => {
    const text = `before${TEXT_BREAK}the cat${TEXT_BREAK}after`
    expect(getTextMatchContext(text, [11, 14])).toBe('the cat')
    expect(getTextMatchContext(`${TEXT_BREAK}cat`, [1, 4])).toBe('cat')
  })
})
