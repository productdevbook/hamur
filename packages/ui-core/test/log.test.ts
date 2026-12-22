import { describe, expect, it } from 'vitest'
import {
  LOG_ITEMS_WARNING,
  LOG_NAME_WARNING,
  diffLogItems,
  getLogAnnouncements,
  getLogJumpLabel,
  getLogWarnings,
} from '../src/log'
import type { LogBatch } from '../src/log'

const list = (text: string) => text.split('')

describe('diffLogItems', () => {
  it.each([
    { name: 'an append', from: 'abc', to: 'abcde', added: 'de', dropped: '', reset: false },
    { name: 'a prepend', from: 'abc', to: 'xyabc', added: '', dropped: '', reset: false },
    { name: 'a trim', from: 'abc', to: 'bc', added: '', dropped: '', reset: false },
    { name: 'a trim and an append', from: 'abc', to: 'bcd', added: 'd', dropped: '', reset: false },
    { name: 'an insertion', from: 'abc', to: 'abxc', added: '', dropped: '', reset: false },
    {
      name: 'a prepend and an append',
      from: 'bc',
      to: 'abcd',
      added: 'd',
      dropped: '',
      reset: false,
    },
    { name: 'a retraction', from: 'abc', to: 'ab', added: '', dropped: 'c', reset: false },
    {
      name: 'a replaced last item',
      from: 'abc',
      to: 'abd',
      added: 'd',
      dropped: 'c',
      reset: false,
    },
    {
      name: 'a retraction before a kept item',
      from: 'abcd',
      to: 'abd',
      added: '',
      dropped: 'c',
      reset: false,
    },
    {
      name: 'a trim, a retraction and an append',
      from: 'abcd',
      to: 'bde',
      added: 'e',
      dropped: 'c',
      reset: false,
    },
    { name: 'a replaced list', from: 'abc', to: 'xyz', added: '', dropped: 'abc', reset: true },
    { name: 'a cleared list', from: 'abc', to: '', added: '', dropped: 'abc', reset: false },
    { name: 'the first items', from: '', to: 'ab', added: 'ab', dropped: '', reset: false },
  ])('reads $name', ({ from, to, added, dropped, reset }) => {
    const change = diffLogItems(list(from), list(to))
    expect(change.added.join('')).toBe(added)
    expect(change.dropped.join('')).toBe(dropped)
    expect(change.reset).toBe(reset)
  })
})

describe('diffLogItems, replaced and trimmed items', () => {
  it.each([
    { name: 'an item before a kept one', from: 'atc', to: 'arc', replaced: 'tr' },
    { name: 'the first item', from: 'tc', to: 'rc', replaced: 'tr' },
    { name: 'two items', from: 'atuc', to: 'arsc', replaced: 'tr us' },
    { name: 'one of a trimmed run', from: 'atc', to: 'rc', replaced: 'tr', trimmed: 'a' },
    { name: 'one under older items', from: 'tc', to: 'xyrc', replaced: 'tr' },
    { name: 'none where only the last goes', from: 'at', to: 'ar', dropped: 't', added: 'r' },
    { name: 'none where the neighbors changed places', from: 'atbc', to: 'brac', dropped: 't' },
  ])('replaces $name', ({ from, to, replaced = '', trimmed = '', dropped = '', added = '' }) => {
    const change = diffLogItems(list(from), list(to))
    expect(change.replaced.map((pair) => pair.join('')).join(' ')).toBe(replaced)
    expect(change.trimmed.join('')).toBe(trimmed)
    expect(change.dropped.join('')).toBe(dropped)
    expect(change.added.join('')).toBe(added)
  })

  it.each([
    { name: 'behind a pinned first item as others come', from: 'pabc', to: 'pbcd', trimmed: 'a' },
    { name: 'behind it with nothing new', from: 'pabc', to: 'pbc', dropped: 'a' },
    { name: 'further down as others come', from: 'pabc', to: 'pacd', dropped: 'b' },
  ])('reads what goes $name', ({ from, to, trimmed = '', dropped = '' }) => {
    const change = diffLogItems(list(from), list(to))
    expect(change.trimmed.join('')).toBe(trimmed)
    expect(change.dropped.join('')).toBe(dropped)
  })
})

describe('diffLogItems, more items than a call takes arguments', () => {
  const count = 200_000
  const items = Array.from({ length: count + 2 }, (_, index) => index)

  it.each([
    { name: 'trims the oldest', next: items.slice(-1), trimmed: count + 1, dropped: 0 },
    { name: 'drops the middle', next: [0, count + 1], trimmed: 0, dropped: count },
    { name: 'drops the newest', next: [0], trimmed: 0, dropped: count + 1 },
  ])('$name', ({ next, trimmed, dropped }) => {
    const change = diffLogItems(items, next)
    expect(change.trimmed).toHaveLength(trimmed)
    expect(change.dropped).toHaveLength(dropped)
  })
})

describe('getLogAnnouncements', () => {
  const batch = (overrides: Partial<LogBatch>): LogBatch => ({
    announce: 'text',
    count: 2,
    texts: ['One', 'Two'],
    limit: 3,
    labels: undefined,
    ...overrides,
  })

  it('says each text up to the limit and the count above it', () => {
    expect(getLogAnnouncements(batch({}))).toEqual(['One', 'Two'])
    expect(getLogAnnouncements(batch({ limit: 1 }))).toEqual(['2 new messages'])
  })

  it('says the count when a text cannot be read', () => {
    expect(getLogAnnouncements(batch({ count: 3 }))).toEqual(['3 new messages'])
  })

  it('says only the count with `count`, one in the singular', () => {
    expect(getLogAnnouncements(batch({ announce: 'count' }))).toEqual(['2 new messages'])
    expect(getLogAnnouncements(batch({ announce: 'count', count: 1 }))).toEqual(['1 new message'])
  })

  it.each([{ announce: 'off' as const }, { announce: 'native' as const }])(
    'is silent with $announce',
    ({ announce }) => {
      expect(getLogAnnouncements(batch({ announce }))).toEqual([])
    },
  )

  it('leaves out an item with no text and an empty label', () => {
    expect(getLogAnnouncements(batch({ texts: ['One', ' '] }))).toEqual(['One'])
    expect(getLogAnnouncements(batch({ announce: 'count', labels: { added: '' } }))).toEqual([])
  })

  it('takes the label as a text or a function', () => {
    const count = (added: string | ((count: number) => string)) =>
      getLogAnnouncements(batch({ announce: 'count', labels: { added } }))
    expect(count('{count} yeni')).toEqual(['2 yeni'])
    expect(count((value) => (value > 1 ? 'many: {count}' : 'one'))).toEqual(['many: 2'])
  })
})

describe('getLogJumpLabel', () => {
  it('says where it goes, or how many are new', () => {
    expect(getLogJumpLabel(undefined, 0)).toBe('Jump to latest')
    expect(getLogJumpLabel(undefined, 4)).toBe('4 new')
    expect(getLogJumpLabel({ unread: '{count} yeni' }, 4)).toBe('4 yeni')
    expect(getLogJumpLabel({ unread: '' }, 4)).toBe('Jump to latest')
  })
})

describe('getLogWarnings', () => {
  const facts = { announce: 'text' as const, named: true, filled: true, items: 3, virtual: false }

  it('asks for a name', () => {
    expect(getLogWarnings(facts)).toEqual([])
    expect(getLogWarnings({ ...facts, named: false })).toEqual([LOG_NAME_WARNING])
  })

  it('asks for Items only where they are announced and nothing else counts them', () => {
    const bare = { ...facts, items: 0 }
    expect(getLogWarnings(bare)).toEqual([LOG_ITEMS_WARNING])
    expect(getLogWarnings({ ...bare, filled: false })).toEqual([])
    expect(getLogWarnings({ ...bare, virtual: true })).toEqual([])
    expect(getLogWarnings({ ...bare, announce: 'native' })).toEqual([])
  })
})
