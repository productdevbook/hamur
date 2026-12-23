import { getRangeLocale } from './range'
import { DEFAULT_LOG_LABELS, LOG_DEFAULTS } from './log'
import type { LogAnnounce, LogLabels } from './log'
import { formatPaginationLabel } from './pagination'
import { mergeTagListLabels } from './tag-list'

/**
 * The pure decisions of MessageThread: the rows of a conversation (days, the unread position and
 * the groups), the dates and texts, the keys between messages, the branches and the development
 * warnings. Following, counting and announcing are `log.ts`. Nothing here reads the DOM or the clock.
 */

/** What new messages announce: their author and text, only how many there are, or nothing. */
export type MessageThreadAnnounce = Exclude<LogAnnounce, 'native'>

export const MESSAGE_THREAD_ANNOUNCE = ['text', 'count', 'off'] as const

/** Where a thread opens: at its UnreadMarker, or at its end. */
export type MessageThreadInitialPosition = 'unread' | 'end'

export const MESSAGE_THREAD_INITIAL_POSITION = ['unread', 'end'] as const

export interface MessageThreadLabels extends LogLabels {
  /** The announcement of a message; `{author}` is its Author's text and `{text}` its Body's. */
  message: string
  /** The announcement of a message that is still pending; `{author}` is its Author's text. */
  replying: string
  /** The UnreadMarker. */
  unreadMarker: string
  /** The name of the Branches group. */
  branches: string
  previousBranch: string
  nextBranch: string
  /** The announcement of the branch shown; `{branch}` counts from 1 and `{count}` is how many. */
  branch: string
}

export const DEFAULT_MESSAGE_THREAD_LABELS: MessageThreadLabels = {
  ...DEFAULT_LOG_LABELS,
  message: '{author}: {text}',
  replying: '{author} is replying',
  unreadMarker: 'New messages',
  branches: 'Responses',
  previousBranch: 'Previous response',
  nextBranch: 'Next response',
  branch: 'Response {branch} of {count}',
}

export const MESSAGE_THREAD_DEFAULTS = {
  following: LOG_DEFAULTS.following,
  endThreshold: LOG_DEFAULTS.endThreshold,
  announce: 'text' as MessageThreadAnnounce,
  announceDelay: LOG_DEFAULTS.announceDelay,
  announceLimit: LOG_DEFAULTS.announceLimit,
  initialPosition: 'unread' as MessageThreadInitialPosition,
  followOwn: true,
  groupGap: 300_000,
}

export function getMessageThreadLabels(
  labels: Partial<MessageThreadLabels> | undefined,
): MessageThreadLabels {
  return mergeTagListLabels(DEFAULT_MESSAGE_THREAD_LABELS, labels)
}

// ---------------------------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------------------------

const formatters = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>()

function getFormatter(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options)
    formatters.set(key, formatter)
  }
  return formatter
}

const isValid = (date: Date | number) => Number.isFinite(Number(date))

/** The calendar day of a moment in `timeZone`, as `YYYY-MM-DD`; `''` for an invalid date. */
export function getMessageThreadDay(date: Date | number, timeZone?: string | undefined) {
  if (!isValid(date)) return ''
  const parts = getFormatter('en-US-u-ca-gregory-nu-latn', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type: string) => parts.find((each) => each.type === type)?.value ?? ''
  return `${part('year').padStart(4, '0')}-${part('month')}-${part('day')}`
}

/** How many calendar days `day` is after `from`, both as `YYYY-MM-DD`. */
const daysAfter = (day: string, from: string) =>
  Math.round((Date.parse(day) - Date.parse(from)) / 86_400_000)

export const MESSAGE_THREAD_DATE_FORMAT: Intl.DateTimeFormatOptions = { dateStyle: 'full' }
export const MESSAGE_THREAD_TIME_FORMAT: Intl.DateTimeFormatOptions = {
  hour: 'numeric',
  minute: '2-digit',
}

export interface MessageThreadDateInput {
  date: Date | number
  format?: Intl.DateTimeFormatOptions | undefined
  locale?: string | undefined
  timeZone?: string | undefined
  /** The moment of now, `null` until the page is hydrated: a server's day is not the reader's. */
  now: number | null
}

export interface MessageThreadDateText {
  /** The machine-readable value of the `<time>`. */
  dateTime: string | undefined
  text: string
}

/** Until the page is hydrated the server's locale and time zone are not the reader's. */
const zoneOf = ({ timeZone, now }: MessageThreadDateInput) =>
  timeZone ?? (now === null ? 'UTC' : undefined)

const formatWith = (input: MessageThreadDateInput, format: Intl.DateTimeFormatOptions) =>
  getFormatter(getRangeLocale(input.locale, input.now !== null) as string | undefined, {
    timeZone: zoneOf(input),
    ...format,
  }).format(input.date)

/**
 * A DateSeparator's text: "Today" and "Yesterday" in the reader's language once the page is
 * hydrated, else the date. A `format` of the app's always formats the date, in the thread's time zone.
 */
export function getMessageThreadDate(input: MessageThreadDateInput): MessageThreadDateText {
  const { date, format, locale, now } = input
  if (!isValid(date)) return { dateTime: undefined, text: '' }
  const zone = zoneOf(input)
  const day = getMessageThreadDay(date, zone)
  if (now !== null && !format) {
    const days = daysAfter(day, getMessageThreadDay(now, zone))
    if (days === 0 || days === -1) {
      const word = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day')
      const [first = ''] = word
      return { dateTime: day, text: first.toLocaleUpperCase(locale) + word.slice(first.length) }
    }
  }
  return {
    dateTime: day,
    text: formatWith(input, { ...(format ?? MESSAGE_THREAD_DATE_FORMAT), timeZone: zone }),
  }
}

/** A Time's text: the hour and the minute, or the app's `format`. */
export function getMessageThreadTime(input: MessageThreadDateInput): MessageThreadDateText {
  if (!isValid(input.date)) return { dateTime: undefined, text: '' }
  return {
    dateTime: new Date(input.date).toISOString(),
    text: formatWith(input, input.format ?? MESSAGE_THREAD_TIME_FORMAT),
  }
}

// ---------------------------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------------------------

export type MessageThreadRow<Message> =
  | { type: 'date'; key: string; date: Date | number }
  | { type: 'unread'; key: string }
  | {
      type: 'message'
      key: string
      message: Message
      /** Whether it is the first of its author's messages in a row. */
      groupStart: boolean
      /** Whether it is the last of them. */
      groupEnd: boolean
    }

export interface MessageThreadRowsOptions<Message> {
  getId: (message: Message) => string
  /** What tells one author from another: an id, or the name. */
  getAuthor: (message: Message) => string
  getDate: (message: Message) => Date | number
  /** The most time between two messages of a group, in milliseconds. */
  groupGap?: number | undefined
  /** The time zone the days are counted in; the runtime's by default. */
  timeZone?: string | undefined
  /** The id of the first unread message. */
  unreadId?: string | null | undefined
}

export const MESSAGE_THREAD_UNREAD_KEY = 'unread'

const DATE_KEY = 'date-'

/** The key of a message's row. */
export const getMessageThreadRowKey = (id: string) => `message-${id}`

/** Whether a row is a message: the app may give those keys of its own. */
export const isMessageThreadMessageKey = (key: string) =>
  key !== MESSAGE_THREAD_UNREAD_KEY && !key.startsWith(DATE_KEY)

/**
 * The rows of a conversation, oldest first: one date row before the first message of each day, the
 * unread row before the message `unreadId` names, and the messages with their place in a group. A
 * group ends at another author, another day, the unread row, or more than `groupGap` after the
 * message before.
 */
export function getMessageThreadRows<Message>(
  messages: readonly Message[],
  options: MessageThreadRowsOptions<Message>,
): MessageThreadRow<Message>[] {
  const { getId, getAuthor, getDate, timeZone, unreadId } = options
  const groupGap = options.groupGap ?? MESSAGE_THREAD_DEFAULTS.groupGap
  const rows: MessageThreadRow<Message>[] = []
  const days = new Set<string>()
  let last: (MessageThreadRow<Message> & { type: 'message' }) | undefined
  let before: { author: string; time: number; day: string } | undefined
  for (const message of messages) {
    const id = getId(message)
    const date = getDate(message)
    const author = getAuthor(message)
    const time = Number(date)
    const day = getMessageThreadDay(date, timeZone)
    if (day !== '' && !days.has(day)) {
      days.add(day)
      rows.push({ type: 'date', key: `${DATE_KEY}${day}`, date })
    }
    const unread = unreadId != null && id === unreadId
    if (unread) rows.push({ type: 'unread', key: MESSAGE_THREAD_UNREAD_KEY })
    const groupStart =
      !before ||
      unread ||
      before.author !== author ||
      before.day !== day ||
      Math.abs(time - before.time) > groupGap
    if (last && groupStart) last.groupEnd = true
    last = {
      type: 'message',
      key: getMessageThreadRowKey(id),
      message,
      groupStart,
      groupEnd: false,
    }
    rows.push(last)
    before = { author, time, day }
  }
  if (last) last.groupEnd = true
  return rows
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/** The announcement of a message; `''` while its Body has no text. */
export function getMessageThreadAnnouncement(
  labels: Partial<MessageThreadLabels> | undefined,
  author: string,
  text: string,
) {
  if (text === '') return ''
  if (author === '') return text
  return formatPaginationLabel(getMessageThreadLabels(labels).message, { author, text })
}

/** The announcement of a pending message; `''` when nothing names its author. */
export function getMessageThreadReplying(
  labels: Partial<MessageThreadLabels> | undefined,
  author: string,
) {
  return author === ''
    ? ''
    : formatPaginationLabel(getMessageThreadLabels(labels).replying, { author })
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

/** The message a key moves to from the one at `index`; `null` for another key or no move. */
export function getMessageThreadKeyTarget(
  key: string,
  index: number,
  count: number,
): number | null {
  if (index < 0 || index >= count) return null
  let next: number
  switch (key) {
    case 'ArrowUp':
      next = index - 1
      break
    case 'ArrowDown':
      next = index + 1
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = count - 1
      break
    default:
      return null
  }
  return next < 0 || next >= count || next === index ? null : next
}

// ---------------------------------------------------------------------------------------------
// Branches
// ---------------------------------------------------------------------------------------------

/** The branch shown, within the ones there are. */
export function clampMessageThreadBranch(branch: number, count: number) {
  const last = Math.max(0, Math.trunc(count) - 1)
  return Number.isFinite(branch) ? Math.min(last, Math.max(0, Math.trunc(branch))) : 0
}

/** The BranchCount's text: "2 / 3". */
export function getMessageThreadBranchCount(branch: number, count: number) {
  return `${clampMessageThreadBranch(branch, count) + 1} / ${count}`
}

/** The announcement of the branch shown: "Response 2 of 3". */
export function getMessageThreadBranchLabel(
  labels: Partial<MessageThreadLabels> | undefined,
  branch: number,
  count: number,
) {
  return formatPaginationLabel(getMessageThreadLabels(labels).branch, {
    branch: clampMessageThreadBranch(branch, count) + 1,
    count,
  })
}

/**
 * Whether what follows `message` was exchanged for something else: another branch of it brings its
 * own replies. Messages added after the ones that were there are new ones.
 */
export function isMessageThreadTailReplaced<T>(
  previous: readonly T[],
  next: readonly T[],
  message: T,
) {
  const from = previous.indexOf(message)
  const to = next.indexOf(message)
  if (from < 0 || to < 0) return false
  if (from === previous.length - 1) return to < next.length - 1
  const left = new Set(next.slice(to + 1))
  return previous.slice(from + 1).some((each) => !left.has(each))
}

// ---------------------------------------------------------------------------------------------
// Warnings
// ---------------------------------------------------------------------------------------------

export const getMessageThreadDuplicateWarning = (id: string) =>
  `MessageThread: two messages have the \`messageId\` "${id}", so scrolling to it reaches only the ` +
  'first. Give each <MessageThread.Message> an id of its own.'

export const MESSAGE_THREAD_NAME_WARNING =
  'MessageThread: a message has no accessible name, so screen readers announce it without saying who ' +
  'wrote it. Render a <MessageThread.Author> and a <MessageThread.Time> inside it, also in a message ' +
  'that continues a group: the Author is then hidden from sight only.'

export const MESSAGE_THREAD_BODY_WARNING =
  'MessageThread: a message has no <MessageThread.Body>, so its text is not announced. Render the ' +
  'text inside a <MessageThread.Body>, or pass `announce={false}` to the message.'

export interface MessageThreadFacts {
  id: string
  named: boolean
  body: boolean
  /** Whether the message is announced. */
  announced: boolean
}

/** The warnings for the messages mounted. */
export function getMessageThreadWarnings(messages: readonly MessageThreadFacts[]): string[] {
  const warnings = new Set<string>()
  const ids = new Set<string>()
  for (const message of messages) {
    if (ids.has(message.id)) warnings.add(getMessageThreadDuplicateWarning(message.id))
    ids.add(message.id)
    if (!message.named) warnings.add(MESSAGE_THREAD_NAME_WARNING)
    if (message.announced && !message.body) warnings.add(MESSAGE_THREAD_BODY_WARNING)
  }
  return Array.from(warnings)
}

/** A warning of Log's in the words of MessageThread, whose parts are other ones. */
export function getMessageThreadLogWarning(warning: string) {
  return warning
    .replace(/^Log:/, 'MessageThread:')
    .replace(/<Log\.Item>/g, '<MessageThread.Message>')
    .replace(/<Log\./g, '<MessageThread.')
    .replace(/\bnew Items\b/g, 'new messages')
    .replace(/\bthe Items\b/g, 'the messages')
    .replace(/, or pass `announce="native"`[^`]*or `announce="off"`/, ', or pass `announce="off"`')
    .replace(/\bthe log\b/g, 'the thread')
}
