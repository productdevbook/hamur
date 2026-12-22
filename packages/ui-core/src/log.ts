import { FOLLOW_THRESHOLD } from './follow'
import { formatPaginationLabel } from './pagination'

/**
 * The pure decisions of Log: the defaults and texts, which Items of a changed list are new, what a
 * batch of them announces, and the development warnings. The follow state is `follow.ts`. Nothing
 * here reads the DOM.
 */

/**
 * What new Items announce: their text, only how many there are, nothing, or whatever the browser
 * announces of `role="log"` by itself.
 */
export type LogAnnounce = 'text' | 'count' | 'off' | 'native'

export const LOG_ANNOUNCE = ['text', 'count', 'off', 'native'] as const

export interface LogLabels {
  /** The JumpToEnd button while nothing new arrived. */
  jumpToEnd: string
  /** The JumpToEnd button with new Items; `{count}` is how many. */
  unread: string
  /** The announcement of several Items; `{count}` is how many. A function chooses the form. */
  added: string | ((count: number) => string)
}

export const DEFAULT_LOG_LABELS: LogLabels = {
  jumpToEnd: 'Jump to latest',
  unread: '{count} new',
  added: (count) => (count === 1 ? '1 new message' : '{count} new messages'),
}

export const LOG_DEFAULTS = {
  following: true,
  endThreshold: FOLLOW_THRESHOLD,
  announce: 'text' as LogAnnounce,
  announceDelay: 1000,
  announceLimit: 3,
}

/** An element with this attribute, and all it holds, is left out of an Item's announced text. */
export const LOG_IGNORE_ATTRIBUTE = 'data-log-ignore'

export function getLogLabels(labels: Partial<LogLabels> | undefined): LogLabels {
  return {
    jumpToEnd: labels?.jumpToEnd ?? DEFAULT_LOG_LABELS.jumpToEnd,
    unread: labels?.unread ?? DEFAULT_LOG_LABELS.unread,
    added: labels?.added ?? DEFAULT_LOG_LABELS.added,
  }
}

/** The JumpToEnd button's text, which is its name: how many are new, else where it goes. */
export function getLogJumpLabel(labels: Partial<LogLabels> | undefined, unread: number) {
  const { jumpToEnd, unread: count } = getLogLabels(labels)
  return unread > 0 && count ? formatPaginationLabel(count, { count: unread }) : jumpToEnd
}

/** The announcement of `count` Items; `''` for an empty label. */
export function getLogAddedLabel(labels: Partial<LogLabels> | undefined, count: number) {
  const { added } = getLogLabels(labels)
  return formatPaginationLabel(typeof added === 'function' ? added(count) : added, { count })
}

export interface LogChange<T> {
  /** The items after the last known one: what arrived. */
  added: readonly T[]
  /** The items taken out after one that stays: retracted lines. */
  dropped: readonly T[]
  /** The oldest items taken out, also behind a first item that stays while others are added. */
  trimmed: readonly T[]
  /** The items another one took the place of (a new key for the same line), with that one. */
  replaced: readonly (readonly [T, T])[]
  /** Nothing known is left: another conversation. */
  reset: boolean
}

/**
 * What a changed list says. Items before a known one are history or an insertion and are neither;
 * the first items of an empty log arrived.
 */
export function diffLogItems<T>(previous: readonly T[], next: readonly T[]): LogChange<T> {
  const trimmed: T[] = []
  const replaced: [T, T][] = []
  if (previous.length === 0) return { added: next, dropped: [], trimmed, replaced, reset: false }
  const known = new Set(previous)
  let last = next.length - 1
  while (last >= 0 && !known.has(next[last])) last -= 1
  if (last < 0) {
    return { added: [], dropped: previous, trimmed, replaced, reset: next.length > 0 }
  }
  const added = next.slice(last + 1)
  const dropped: T[] = []
  const places = new Map(next.map((item, index) => [item, index]))
  const pinned = places.has(previous[0])
  let gone: T[] = []
  let kept = 0
  let before = -1
  for (const item of previous) {
    const place = places.get(item)
    if (place === undefined) {
      gone.push(item)
      continue
    }
    if (gone.length > 0) {
      let start = place
      while (start > 0 && !known.has(next[start - 1])) start -= 1
      // Another neighbor before them: the kept items changed places.
      const count = start - 1 === before ? Math.min(gone.length, place - start) : 0
      const rest = gone.length - count
      for (let index = 0; index < count; index += 1) {
        replaced.push([gone[rest + index], next[place - count + index]])
      }
      const oldest = kept === 0 || (kept === 1 && pinned && added.length > 0)
      const taken = oldest ? trimmed : dropped
      for (let index = 0; index < rest; index += 1) taken.push(gone[index])
      gone = []
    }
    before = place
    kept += 1
  }
  for (const item of gone) dropped.push(item)
  return { added, dropped, trimmed, replaced, reset: false }
}

export interface LogBatch {
  announce: LogAnnounce
  /** The Items of the batch. */
  count: number
  /** Their texts; an Item whose text cannot be read (its row is not mounted) has none here. */
  texts: readonly string[]
  limit: number
  labels: Partial<LogLabels> | undefined
}

/** The messages a batch writes into the Status, one per element. */
export function getLogAnnouncements(batch: LogBatch): string[] {
  const { announce, count, texts, limit, labels } = batch
  if (count === 0 || announce === 'off' || announce === 'native') return []
  const messages =
    announce === 'text' && count <= limit && texts.length === count
      ? texts
      : [getLogAddedLabel(labels, count)]
  return messages.filter((message) => message.trim() !== '')
}

export const LOG_NAME_WARNING =
  'Log: the Viewport has no accessible name, so screen readers announce it as "log" without saying ' +
  'which one. Pass `aria-label` or `aria-labelledby` to <Log.Viewport>.'

export const LOG_ITEMS_WARNING =
  'Log: the Content has no <Log.Item>, so new lines are neither counted nor announced. Render each ' +
  'line as a <Log.Item>, or pass `announce="native"` for plain text the browser announces itself, or ' +
  '`announce="off"`.'

export const LOG_STATUS_WARNING =
  'Log: new Items arrived and no <Log.Status> is mounted, so they were not announced. Render ' +
  '<Log.Status> as the last child of <Log.Root>, or pass `announce="off"`.'

export const LOG_VIRTUALIZER_SCROLLER_WARNING =
  'Log: a Virtualizer inside the Viewport renders the Items but does not scroll the Viewport, so ' +
  'the log cannot follow its end. Pass the Viewport element as its `scrollElement`.'

export const LOG_VIRTUALIZER_ANCHOR_WARNING =
  'Log: the Virtualizer inside the Viewport has `anchor="start"`, so it does not stay at the end as ' +
  'rows are added. Pass `anchor="end"` to it.'

export interface LogFacts {
  announce: LogAnnounce
  named: boolean
  /** Whether the Content is taller than the Viewport: more than an empty state. */
  filled: boolean
  /** The Items mounted. */
  items: number
  /** Whether a Virtualizer draws the rows. */
  virtual: boolean
}

/** The warnings for a bound Log. */
export function getLogWarnings(facts: LogFacts): string[] {
  const warnings: string[] = []
  if (!facts.named) warnings.push(LOG_NAME_WARNING)
  const speaks = facts.announce === 'text' || facts.announce === 'count'
  if (speaks && facts.filled && facts.items === 0 && !facts.virtual) {
    warnings.push(LOG_ITEMS_WARNING)
  }
  return warnings
}
