import { describe, expect, it } from 'vitest'
import {
  LOG_ITEMS_WARNING,
  LOG_NAME_WARNING,
  LOG_STATUS_WARNING,
  LOG_VIRTUALIZER_ANCHOR_WARNING,
  LOG_VIRTUALIZER_SCROLLER_WARNING,
} from '../src/log'
import {
  MESSAGE_THREAD_BODY_WARNING,
  MESSAGE_THREAD_NAME_WARNING,
  clampMessageThreadBranch,
  getMessageThreadAnnouncement,
  getMessageThreadBranchCount,
  getMessageThreadBranchLabel,
  getMessageThreadDate,
  getMessageThreadDay,
  getMessageThreadDuplicateWarning,
  getMessageThreadKeyTarget,
  getMessageThreadLogWarning,
  getMessageThreadReplying,
  getMessageThreadRows,
  getMessageThreadTime,
  getMessageThreadWarnings,
  isMessageThreadTailReplaced,
} from '../src/message-thread'
import type { MessageThreadRowsOptions } from '../src/message-thread'

interface Sent {
  id: string
  by: string
  at: number
}

const MINUTE = 60_000
const NOON = Date.UTC(2026, 0, 5, 12)

const options: MessageThreadRowsOptions<Sent> = {
  getId: (message) => message.id,
  getAuthor: (message) => message.by,
  getDate: (message) => message.at,
  timeZone: 'UTC',
}

const sent = (id: string, by: string, at: number): Sent => ({ id, by, at })

/** The rows as text: `[day]`, `!`, and a message with `(` where its group starts and `)` where it ends. */
const read = (messages: Sent[], given: Partial<MessageThreadRowsOptions<Sent>> = {}) =>
  getMessageThreadRows(messages, { ...options, ...given })
    .map((row) => {
      if (row.type === 'date') return `[${row.key.replace('date-', '')}]`
      if (row.type === 'unread') return '!'
      return `${row.groupStart ? '(' : ''}${row.message.id}${row.groupEnd ? ')' : ''}`
    })
    .join(' ')

describe('getMessageThreadRows', () => {
  it('gives nothing for no messages', () => {
    expect(getMessageThreadRows([], options)).toEqual([])
  })

  it('ends a group at another author', () => {
    expect(
      read([sent('a', 'Ada', NOON), sent('b', 'Ada', NOON + 1), sent('c', 'Grace', NOON + 2)]),
    ).toBe('[2026-01-05] (a b) (c)')
  })

  it.each([
    { gap: 5 * MINUTE, expected: '[2026-01-05] (a b)' },
    { gap: 5 * MINUTE + 1, expected: '[2026-01-05] (a) (b)' },
  ])('measures the gap from the message before: $gap ms', ({ gap, expected }) => {
    expect(read([sent('a', 'Ada', NOON), sent('b', 'Ada', NOON + gap)])).toBe(expected)
  })

  it('keeps a group that lasts longer than the gap', () => {
    const messages = ['a', 'b', 'c'].map((id, index) => sent(id, 'Ada', NOON + index * 4 * MINUTE))
    expect(read(messages)).toBe('[2026-01-05] (a b c)')
    expect(read(messages, { groupGap: 3 * MINUTE })).toBe('[2026-01-05] (a) (b) (c)')
  })

  it.each([
    { timeZone: 'UTC', expected: '[2026-01-05] (a) [2026-01-06] (b)' },
    { timeZone: 'America/New_York', expected: '[2026-01-05] (a b)' },
  ])('counts the days in $timeZone', ({ timeZone, expected }) => {
    const midnight = Date.UTC(2026, 0, 6)
    const messages = [sent('a', 'Ada', midnight - 1000), sent('b', 'Ada', midnight + 1000)]
    expect(read(messages, { timeZone })).toBe(expected)
  })

  it('keeps a day of 23 hours whole', () => {
    // Clocks in New York go from 2 to 3 on 2026-03-08: the day ends 23 hours after it starts.
    const start = Date.UTC(2026, 2, 8, 5)
    const messages = [
      sent('a', 'Ada', start),
      sent('b', 'Ada', start + 23 * 60 * MINUTE - 1),
      sent('c', 'Ada', start + 23 * 60 * MINUTE),
    ]
    expect(read(messages, { timeZone: 'America/New_York' })).toBe(
      '[2026-03-08] (a) (b) [2026-03-09] (c)',
    )
  })

  it('ends a group at the unread row, which follows the day', () => {
    const messages = [sent('a', 'Ada', NOON), sent('b', 'Ada', NOON + 1)]
    expect(read(messages, { unreadId: 'b' })).toBe('[2026-01-05] (a) ! (b)')
    expect(read(messages, { unreadId: 'a' })).toBe('[2026-01-05] ! (a b)')
    expect(read(messages, { unreadId: 'gone' })).toBe('[2026-01-05] (a b)')
  })

  it('gives one row to a day whose messages are out of order, and keys that are unique', () => {
    const next = Date.UTC(2026, 0, 6)
    const messages = [sent('a', 'Ada', NOON), sent('b', 'Ada', next), sent('c', 'Ada', next - 1)]
    expect(read(messages)).toBe('[2026-01-05] (a) [2026-01-06] (b) (c)')
    const keys = getMessageThreadRows(
      [sent('unread', 'Ada', NOON), sent('date-2026-01-05', 'Ada', NOON)],
      { ...options, unreadId: 'unread' },
    ).map((row) => row.key)
    expect(new Set(keys).size).toBe(4)
  })
})

describe('dates', () => {
  const input = { locale: 'en-US', timeZone: 'UTC', now: NOON }
  const DAY = 24 * 60 * MINUTE

  it('reads the day in a time zone', () => {
    expect(getMessageThreadDay(Date.UTC(2026, 0, 6, 1), 'America/New_York')).toBe('2026-01-05')
    expect(getMessageThreadDay(new Date(Date.UTC(2026, 0, 6, 1)), 'UTC')).toBe('2026-01-06')
    expect(getMessageThreadDay(Number.NaN, 'UTC')).toBe('')
  })

  it.each([
    { name: 'today', date: NOON - 11 * 60 * MINUTE, text: 'Today' },
    { name: 'yesterday', date: NOON - 13 * 60 * MINUTE, text: 'Yesterday' },
    { name: 'the day before', date: NOON - 2 * DAY, text: 'Saturday, January 3, 2026' },
    { name: 'tomorrow', date: NOON + DAY, text: 'Tuesday, January 6, 2026' },
  ])('writes $name', ({ date, text }) => {
    expect(getMessageThreadDate({ ...input, date }).text).toBe(text)
  })

  it('writes the word in the language of the reader', () => {
    expect(getMessageThreadDate({ ...input, locale: 'tr', date: NOON }).text).toBe('Bugün')
  })

  it('writes the date until the page is hydrated, and with a format of the app', () => {
    const date = 'Monday, January 5, 2026'
    expect(getMessageThreadDate({ ...input, now: null, date: NOON }).text).toBe(date)
    expect(getMessageThreadDate({ date: NOON, now: null })).toEqual({
      dateTime: '2026-01-05',
      text: date,
    })
    const format = { month: 'short', day: 'numeric' } as const
    expect(getMessageThreadDate({ ...input, date: NOON, format }).text).toBe('Jan 5')
  })

  it('writes the day it is grouped under, whatever the time zone of the format', () => {
    const date = Date.UTC(2026, 0, 5, 1)
    const format = { day: 'numeric', timeZone: 'America/Los_Angeles' } as const
    expect(getMessageThreadDate({ ...input, date, format })).toEqual({
      dateTime: '2026-01-05',
      text: '5',
    })
  })

  it('writes a time with its machine-readable moment', () => {
    const { dateTime, text } = getMessageThreadTime({ ...input, date: NOON })
    expect(dateTime).toBe('2026-01-05T12:00:00.000Z')
    expect(text).toMatch(/^12:00\sPM$/)
    expect(getMessageThreadTime({ ...input, date: Number.NaN })).toEqual({
      dateTime: undefined,
      text: '',
    })
  })
})

describe('texts', () => {
  it('names the author of a message, and says nothing of an empty one', () => {
    expect(getMessageThreadAnnouncement(undefined, 'Ada', 'Hi {author}')).toBe('Ada: Hi {author}')
    expect(getMessageThreadAnnouncement(undefined, '', 'Hi')).toBe('Hi')
    expect(getMessageThreadAnnouncement(undefined, 'Ada', '')).toBe('')
    expect(getMessageThreadAnnouncement({ message: '{text} ({author})' }, 'Ada', 'Hi')).toBe(
      'Hi (Ada)',
    )
  })

  it('says who is replying', () => {
    expect(getMessageThreadReplying(undefined, 'Ada')).toBe('Ada is replying')
    expect(getMessageThreadReplying(undefined, '')).toBe('')
    expect(getMessageThreadReplying({ replying: '' }, 'Ada')).toBe('')
  })
})

describe('getMessageThreadKeyTarget', () => {
  it.each([
    { key: 'ArrowUp', from: 2, to: 1 },
    { key: 'ArrowUp', from: 0, to: null },
    { key: 'ArrowDown', from: 2, to: 3 },
    { key: 'ArrowDown', from: 4, to: null },
    { key: 'Home', from: 2, to: 0 },
    { key: 'Home', from: 0, to: null },
    { key: 'End', from: 2, to: 4 },
    { key: 'End', from: 4, to: null },
    { key: 'PageUp', from: 2, to: null },
    { key: 'PageDown', from: 2, to: null },
    { key: 'ArrowLeft', from: 2, to: null },
    { key: 'Home', from: -1, to: null },
  ])('$key from $from goes to $to', ({ key, from, to }) => {
    expect(getMessageThreadKeyTarget(key, from, 5)).toBe(to)
  })
})

describe('branches', () => {
  it.each([
    { branch: 1, count: 3, expected: 1 },
    { branch: 5, count: 3, expected: 2 },
    { branch: -1, count: 3, expected: 0 },
    { branch: Number.NaN, count: 3, expected: 0 },
    { branch: 2, count: 0, expected: 0 },
  ])('keeps $branch of $count within the branches', ({ branch, count, expected }) => {
    expect(clampMessageThreadBranch(branch, count)).toBe(expected)
  })

  it('counts from one', () => {
    expect(getMessageThreadBranchCount(1, 3)).toBe('2 / 3')
    expect(getMessageThreadBranchLabel(undefined, 1, 3)).toBe('Response 2 of 3')
  })

  it.each([
    { name: 'other replies', from: 'amxy', to: 'ampq', replaced: true },
    { name: 'fewer replies', from: 'amxy', to: 'amx', replaced: true },
    { name: 'the first replies', from: 'am', to: 'amx', replaced: true },
    { name: 'a new message after the replies', from: 'amxy', to: 'amxyz', replaced: false },
    { name: 'older messages', from: 'amx', to: 'zamx', replaced: false },
    { name: 'no change', from: 'am', to: 'am', replaced: false },
    { name: 'the message gone', from: 'amx', to: 'ap', replaced: false },
  ])('tells $name', ({ from, to, replaced }) => {
    expect(isMessageThreadTailReplaced(from.split(''), to.split(''), 'm')).toBe(replaced)
  })
})

describe('warnings', () => {
  const good = { id: 'a', named: true, body: true, announced: true }

  it('is silent for messages that are complete', () => {
    expect(getMessageThreadWarnings([good, { ...good, id: 'b' }])).toEqual([])
    expect(getMessageThreadWarnings([{ ...good, body: false, announced: false }])).toEqual([])
  })

  it('names each mistake once', () => {
    expect(
      getMessageThreadWarnings([
        good,
        good,
        { ...good, id: 'b', named: false },
        { ...good, id: 'c', named: false, body: false },
      ]),
    ).toEqual([
      getMessageThreadDuplicateWarning('a'),
      MESSAGE_THREAD_NAME_WARNING,
      MESSAGE_THREAD_BODY_WARNING,
    ])
  })

  it.each([
    LOG_NAME_WARNING,
    LOG_ITEMS_WARNING,
    LOG_STATUS_WARNING,
    LOG_VIRTUALIZER_ANCHOR_WARNING,
    LOG_VIRTUALIZER_SCROLLER_WARNING,
  ])('says %s in its own words', (warning) => {
    const text = getMessageThreadLogWarning(warning)
    expect(text).toMatch(/^MessageThread: /)
    expect(text).not.toMatch(/\bLog\b|\bItems?\b|native|the log\b/)
  })
})
