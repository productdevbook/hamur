import { createCookie, readCookie } from './cookie'
import type { ChangeEventDetails, REASONS } from './events'

export type AnnouncementBannerStorage = 'local' | 'cookie'

export interface AnnouncementBannerItem {
  /** The id of the message, the `value` of its Item. A new message takes a new one. */
  value: string
  /** The message with the highest one is shown first; ties keep the order of the list. `0` by default. */
  priority?: number | undefined
  /** What the Status says when the message arrives later, in place of the Item's text. */
  announcement?: string | undefined
  /** `false` for a message the reader must not lose: it has no Close, and a stored id does not hide it. */
  dismissible?: boolean | undefined
}

export interface AnnouncementBannerLabels {
  /** The name of the Region. */
  region: string
  /** The name of the Close. */
  close: string
}

export type AnnouncementBannerDismissedChangeReason =
  | typeof REASONS.closePress
  | typeof REASONS.storage
  | typeof REASONS.imperativeAction

export type AnnouncementBannerDismissedChangeDetails =
  ChangeEventDetails<AnnouncementBannerDismissedChangeReason>

export const ANNOUNCEMENT_BANNER_DEFAULTS = {
  storageKey: 'announcement-banner' as string | null,
  storage: 'local' as AnnouncementBannerStorage,
}

export const DEFAULT_ANNOUNCEMENT_BANNER_LABELS: AnnouncementBannerLabels = {
  region: 'Announcements',
  close: 'Dismiss announcement',
}

/** The most ids kept, so a cookie stays small. */
export const ANNOUNCEMENT_BANNER_DISMISSED_LIMIT = 50

export function getAnnouncementBannerLabels(
  labels: Partial<AnnouncementBannerLabels> | undefined,
): AnnouncementBannerLabels {
  return {
    region: labels?.region ?? DEFAULT_ANNOUNCEMENT_BANNER_LABELS.region,
    close: labels?.close ?? DEFAULT_ANNOUNCEMENT_BANNER_LABELS.close,
  }
}

/** The messages in the order they are shown: the higher `priority` first, ties as given. */
export function getAnnouncementBannerQueue(
  items: readonly AnnouncementBannerItem[],
): AnnouncementBannerItem[] {
  return [...items].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
}

export interface AnnouncementBannerCurrentInput {
  items: readonly AnnouncementBannerItem[]
  dismissed: readonly string[]
  /** The values that have an Item in the page, `null` while that is not known. */
  rendered?: ReadonlySet<string> | null | undefined
  /** The message that holds focus: a more important one waits until focus leaves it. */
  held?: string | null | undefined
}

/** The value of the message to show, `null` for none. */
export function getAnnouncementBannerCurrent(input: AnnouncementBannerCurrentInput): string | null {
  const { dismissed, rendered, held } = input
  const waiting = getAnnouncementBannerQueue(input.items).filter(
    ({ value, dismissible }) =>
      (dismissible === false || !dismissed.includes(value)) && (!rendered || rendered.has(value)),
  )
  const kept = held != null && waiting.some((item) => item.value === held)
  return kept ? held : (waiting[0]?.value ?? null)
}

export const isAnnouncementBannerDismissible = (
  items: readonly AnnouncementBannerItem[],
  value: string,
) => items.find((item) => item.value === value)?.dismissible !== false

const isSameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index])

/** The dismissed ids, oldest first, with `value` as the newest; the same list when it is there. */
export function addAnnouncementBannerDismissed(
  dismissed: readonly string[],
  value: string,
): readonly string[] {
  return dismissed.includes(value)
    ? dismissed
    : [...dismissed, value].slice(-ANNOUNCEMENT_BANNER_DISMISSED_LIMIT)
}

/** The dismissed ids without `value`, or none without one; the same list when nothing changes. */
export function resetAnnouncementBannerDismissed(
  dismissed: readonly string[],
  value?: string,
): readonly string[] {
  const next = value === undefined ? [] : dismissed.filter((each) => each !== value)
  return isSameIds(next, dismissed) ? dismissed : next
}

/** `next`, or `dismissed` itself when both hold the same ids. */
export const keepAnnouncementBannerDismissed = (
  dismissed: readonly string[],
  next: readonly string[],
) => (isSameIds(next, dismissed) ? dismissed : next)

/** The stored value: the newest ids as a JSON array. */
export const serializeAnnouncementBannerStorage = (dismissed: readonly string[]) =>
  JSON.stringify(dismissed.slice(-ANNOUNCEMENT_BANNER_DISMISSED_LIMIT))

/** The ids of a stored value, `null` when it is absent or not a list. */
export function parseAnnouncementBannerStorage(raw: unknown): string[] | null {
  if (typeof raw !== 'string') return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return null
    const ids = value.filter((each): each is string => typeof each === 'string')
    return Array.from(new Set(ids)).slice(-ANNOUNCEMENT_BANNER_DISMISSED_LIMIT)
  } catch {
    return null
  }
}

/**
 * The dismissed ids in a request's `Cookie` header, for a server that passes them as
 * `defaultDismissed`; `null` when absent or malformed.
 */
export function readAnnouncementBannerStorage(
  cookieHeader: string | null | undefined,
  key: string = ANNOUNCEMENT_BANNER_DEFAULTS.storageKey!,
): string[] | null {
  return parseAnnouncementBannerStorage(readCookie(cookieHeader, key))
}

/** The `document.cookie` assignment that keeps the dismissed ids. */
export const getAnnouncementBannerCookie = (key: string, dismissed: readonly string[]) =>
  createCookie(key, serializeAnnouncementBannerStorage(dismissed))

/** What was shown, and what was known then. */
export interface AnnouncementBannerSnapshot {
  current: string | null
  /** The values of `items`. */
  values: readonly string[]
  dismissed: readonly string[]
}

/**
 * Whether the Status says the message that is current now: one that came after the page was
 * hydrated, once. Not one that waited until another was dismissed, here or in another tab, nor one
 * that a reset brought back.
 */
export function isAnnouncementBannerArrival(
  before: AnnouncementBannerSnapshot,
  after: AnnouncementBannerSnapshot,
  /** The values there at hydration, and those that were current since. */
  known: ReadonlySet<string>,
): boolean {
  const { current } = after
  if (current === null || current === before.current || known.has(current)) return false
  if (before.dismissed.includes(current)) return false
  const isPromoted =
    before.current !== null &&
    after.dismissed.includes(before.current) &&
    before.values.includes(current)
  return !isPromoted
}

export const getAnnouncementBannerItemWarning = (value: string) =>
  `AnnouncementBanner: \`items\` has "${value}", but no Item with that \`value\` is rendered, so the ` +
  'message is skipped. Render an <AnnouncementBanner.Item> for it, or leave it out of `items`.'

export const getAnnouncementBannerEntryWarning = (value: string) =>
  `AnnouncementBanner: the Item "${value}" is not in the Root's \`items\`, so it is never shown. ` +
  'Add an entry with that `value` to `items`.'

export const ANNOUNCEMENT_BANNER_DUPLICATE_WARNING =
  'AnnouncementBanner: two entries of `items` have the same `value`, so dismissing one dismisses ' +
  'both. Give each message its own `value`.'

export const ANNOUNCEMENT_BANNER_STATUS_WARNING =
  'AnnouncementBanner: a message arrived after the page loaded and there is no Status, so screen ' +
  'readers are not told. Render an <AnnouncementBanner.Status /> in the Root, outside the Region.'

/** The warnings for the entries of `items` and the Items in the page. */
export function getAnnouncementBannerWarnings(
  items: readonly AnnouncementBannerItem[],
  rendered: Iterable<string>,
): string[] {
  const entries = new Set(items.map((item) => item.value))
  const inPage = new Set(rendered)
  const warnings: string[] = []
  if (entries.size < items.length) warnings.push(ANNOUNCEMENT_BANNER_DUPLICATE_WARNING)
  for (const value of entries) {
    if (!inPage.has(value)) warnings.push(getAnnouncementBannerItemWarning(value))
  }
  for (const value of inPage) {
    if (!entries.has(value)) warnings.push(getAnnouncementBannerEntryWarning(value))
  }
  return warnings
}
