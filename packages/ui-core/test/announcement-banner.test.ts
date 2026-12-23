import { describe, expect, it } from 'vitest'
import {
  ANNOUNCEMENT_BANNER_DISMISSED_LIMIT,
  ANNOUNCEMENT_BANNER_DUPLICATE_WARNING,
  addAnnouncementBannerDismissed,
  getAnnouncementBannerCookie,
  getAnnouncementBannerCurrent,
  getAnnouncementBannerEntryWarning,
  getAnnouncementBannerItemWarning,
  getAnnouncementBannerLabels,
  getAnnouncementBannerQueue,
  getAnnouncementBannerWarnings,
  isAnnouncementBannerArrival,
  keepAnnouncementBannerDismissed,
  parseAnnouncementBannerStorage,
  readAnnouncementBannerStorage,
  resetAnnouncementBannerDismissed,
  serializeAnnouncementBannerStorage,
} from '../src/announcement-banner'

const ids = (count: number) => Array.from({ length: count }, (_, index) => `m${index}`)

describe('the queue', () => {
  it('puts the higher priority first and keeps the order of ties', () => {
    const items = [
      { value: 'a' },
      { value: 'b', priority: 2 },
      { value: 'c', priority: 0 },
      { value: 'd', priority: 2 },
      { value: 'e', priority: -1 },
    ]
    expect(getAnnouncementBannerQueue(items).map((item) => item.value)).toEqual([
      'b',
      'd',
      'a',
      'c',
      'e',
    ])
    expect(items[0]!.value).toBe('a')
  })

  const items = [{ value: 'a' }, { value: 'b', priority: 1 }]
  it.each([
    { name: 'the first', input: { items, dismissed: [] }, current: 'b' },
    { name: 'the next after a dismissed one', input: { items, dismissed: ['b'] }, current: 'a' },
    { name: 'none when all are dismissed', input: { items, dismissed: ['a', 'b'] }, current: null },
    { name: 'none of an empty list', input: { items: [], dismissed: [] }, current: null },
    {
      name: 'a stored id on a message that is not dismissible',
      input: { items: [{ value: 'a', dismissible: false }], dismissed: ['a'] },
      current: 'a',
    },
    {
      name: 'only those with an Item',
      input: { items, dismissed: [], rendered: new Set(['a']) },
      current: 'a',
    },
    {
      name: 'the one that holds focus',
      input: { items, dismissed: [], held: 'a' },
      current: 'a',
    },
    {
      name: 'the next when the one that held focus is dismissed',
      input: { items, dismissed: ['a'], held: 'a' },
      current: 'b',
    },
    {
      name: 'the next when the one that held focus left the list',
      input: { items, dismissed: [], held: 'gone' },
      current: 'b',
    },
  ])('shows $name', ({ input, current }) => {
    expect(getAnnouncementBannerCurrent(input)).toBe(current)
  })
})

describe('the dismissed ids', () => {
  it('adds the newest last and drops the oldest past the limit', () => {
    const full = ids(ANNOUNCEMENT_BANNER_DISMISSED_LIMIT)
    const next = addAnnouncementBannerDismissed(full, 'new')
    expect(next).toHaveLength(ANNOUNCEMENT_BANNER_DISMISSED_LIMIT)
    expect(next[0]).toBe('m1')
    expect(next.at(-1)).toBe('new')
  })

  it('keeps the same list when nothing changes', () => {
    const list = ['a', 'b']
    expect(addAnnouncementBannerDismissed(list, 'a')).toBe(list)
    expect(resetAnnouncementBannerDismissed(list, 'c')).toBe(list)
    expect(keepAnnouncementBannerDismissed(list, ['a', 'b'])).toBe(list)
    expect(keepAnnouncementBannerDismissed(list, ['b', 'a'])).toEqual(['b', 'a'])
  })

  it('resets one or all', () => {
    expect(resetAnnouncementBannerDismissed(['a', 'b'], 'a')).toEqual(['b'])
    expect(resetAnnouncementBannerDismissed(['a', 'b'])).toEqual([])
  })

  it.each([
    { raw: '["a","b"]', value: ['a', 'b'] },
    { raw: '[]', value: [] },
    { raw: '["a",1,null,"a"]', value: ['a'] },
    { raw: '{"a":1}', value: null },
    { raw: '"a"', value: null },
    { raw: '[', value: null },
    { raw: '', value: null },
    { raw: null, value: null },
    { raw: ['a'], value: null },
  ])('reads $raw as $value', ({ raw, value }) => {
    expect(parseAnnouncementBannerStorage(raw)).toEqual(value)
  })

  it('stores and reads the newest ids only', () => {
    const many = ids(ANNOUNCEMENT_BANNER_DISMISSED_LIMIT + 3)
    const newest = many.slice(3)
    expect(JSON.parse(serializeAnnouncementBannerStorage(many))).toEqual(newest)
    expect(parseAnnouncementBannerStorage(JSON.stringify(many))).toEqual(newest)
  })

  it('goes through a cookie', () => {
    const values = ['a;b', 'ç "q"', '=']
    const pair = getAnnouncementBannerCookie('strip', values).split(';')[0]
    expect(readAnnouncementBannerStorage(`other=1; ${pair}`, 'strip')).toEqual(values)
    expect(readAnnouncementBannerStorage(`${pair}`)).toBeNull()
    expect(readAnnouncementBannerStorage('strip=%', 'strip')).toBeNull()
    expect(readAnnouncementBannerStorage(null)).toBeNull()
    const byDefault = getAnnouncementBannerCookie('announcement-banner', ['a']).split(';')[0]
    expect(readAnnouncementBannerStorage(byDefault)).toEqual(['a'])
  })
})

describe('what the Status says', () => {
  const snapshot = (current: string | null, values: string[], dismissed: string[] = []) => ({
    current,
    values,
    dismissed,
  })
  const base = snapshot('a', ['a', 'b'])
  it.each([
    {
      name: 'a message that arrives over another',
      before: base,
      after: snapshot('c', ['a', 'b', 'c']),
      says: true,
    },
    {
      name: 'a message that arrives with none shown',
      before: snapshot(null, []),
      after: snapshot('c', ['c']),
      says: true,
    },
    {
      name: 'an arrival that waited for focus to leave',
      before: snapshot('a', ['a', 'b', 'c']),
      after: snapshot('c', ['a', 'b', 'c']),
      says: true,
    },
    {
      name: 'a message that takes the place of a dismissed one as it arrives',
      before: base,
      after: snapshot('c', ['a', 'b', 'c'], ['a']),
      says: true,
    },
    {
      name: 'a queued arrival promoted by a dismissal',
      before: snapshot('a', ['a', 'c']),
      after: snapshot('c', ['a', 'c'], ['a']),
      says: false,
    },
    {
      name: 'a message known at hydration',
      before: base,
      after: snapshot('b', ['b']),
      says: false,
    },
    {
      name: 'a message brought back by a reset',
      before: snapshot(null, ['c'], ['c']),
      after: snapshot('c', ['c']),
      says: false,
    },
    { name: 'the same message', before: base, after: base, says: false },
    { name: 'none', before: base, after: snapshot(null, []), says: false },
  ])('$name: $says', ({ before, after, says }) => {
    expect(isAnnouncementBannerArrival(before, after, new Set(['a', 'b']))).toBe(says)
  })
})

describe('labels and warnings', () => {
  it('fills the labels that are not given and keeps an empty one', () => {
    expect(getAnnouncementBannerLabels(undefined)).toEqual({
      region: 'Announcements',
      close: 'Dismiss announcement',
    })
    expect(getAnnouncementBannerLabels({ region: '' })).toEqual({
      region: '',
      close: 'Dismiss announcement',
    })
  })

  it('warns about entries without an Item, Items without an entry and doubles', () => {
    expect(getAnnouncementBannerWarnings([{ value: 'a' }], ['a'])).toEqual([])
    expect(getAnnouncementBannerWarnings([{ value: 'a' }, { value: 'a' }], ['b'])).toEqual([
      ANNOUNCEMENT_BANNER_DUPLICATE_WARNING,
      getAnnouncementBannerItemWarning('a'),
      getAnnouncementBannerEntryWarning('b'),
    ])
  })
})
