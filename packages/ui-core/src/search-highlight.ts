import type { ChangeDetails } from './primitive/options'
import { formatPaginationLabel } from './pagination'
import { mergeTagListLabels } from './tag-list'

/**
 * The pure decisions of Search Highlight: the defaults and texts, when a query is searched, which
 * match is next and which one stays current. The matching is `text-match.ts`. Nothing here reads
 * the DOM.
 */

export interface SearchHighlightLabels {
  /** The name of Previous. */
  previous: string
  /** The name of Next. */
  next: string
  /** The Count's text and the announcement when nothing matches. */
  noResults: string
  /** The Count's text; `{current}` is the position of the current match, `{total}` how many. */
  count: string
  /** The announcement after typing; `{total}` is how many. A function chooses the form. */
  results: string | ((count: number) => string)
  /**
   * The announcement of a step; `{current}`, `{total}` and `{context}`, the text around the match.
   */
  announcement: string | ((current: number, total: string, context: string) => string)
}

export const DEFAULT_SEARCH_HIGHLIGHT_LABELS: SearchHighlightLabels = {
  previous: 'Previous match',
  next: 'Next match',
  noResults: 'No results',
  count: '{current}/{total}',
  results: (count) => (count === 1 ? '{total} result' : '{total} results'),
  announcement: '{current} of {total}: {context}',
}

export const SEARCH_HIGHLIGHT_DEFAULTS = {
  query: '',
  index: -1,
  caseSensitive: false,
  accentSensitive: false,
  wholeWord: false,
  minLength: 1,
  maxMatches: 1000,
  loop: true,
  scrollInsetBlock: 0,
  highlightName: 'search-highlight',
}

/** An element with this attribute, and all it holds, is not searched. */
export const SEARCH_HIGHLIGHT_IGNORE_ATTRIBUTE = 'data-search-highlight-ignore'

/** How long typing has to pause before the number of results is announced, in milliseconds. */
export const SEARCH_HIGHLIGHT_ANNOUNCE_DELAY = 500

/** The rows of a windowed list, as its data. */
export interface SearchHighlightSource {
  /** The number of rows. */
  count: number
  /** The text of a row, as the row renders it. */
  getText(index: number): string
  /** Scrolls a row into view, so it is rendered with `data-index`. */
  scrollToIndex(index: number): void
}

export type SearchHighlightIndexChangeReason =
  | 'imperative-action'
  | 'keyboard'
  | 'previous-press'
  | 'next-press'
  | 'query'
  | 'content'

export type SearchHighlightIndexChangeDetails = ChangeDetails<
  SearchHighlightIndexChangeReason,
  {
    /** The current match in the page, `undefined` without one or while its row is not rendered. */
    range?: Range | undefined
  }
>

export interface SearchHighlightCountChangeDetails {
  readonly reason: 'query' | 'content'
  readonly event: Event
  /** Whether there are more matches than `maxMatches`. */
  readonly limited: boolean
}

export interface SearchHighlightState {
  /** The searched text. */
  query: string
  /** The current match, from 0; `-1` without one. */
  index: number
  /** The number of matches, at most `maxMatches`. */
  count: number
  /** Whether there are more matches than `maxMatches`. */
  limited: boolean
  /** Whether the query is long enough to be searched. */
  searching: boolean
}

export interface SearchHighlightStepState extends SearchHighlightState {
  disabled: boolean
}

export const getSearchHighlightLabels = (labels: Partial<SearchHighlightLabels> | undefined) =>
  mergeTagListLabels(DEFAULT_SEARCH_HIGHLIGHT_LABELS, labels)

/** Whether `query` is searched: `minLength` characters, and not whitespace alone. */
export function isSearchHighlightQuery(query: string, minLength: number) {
  const { length } = Array.from(query.trim())
  return length > 0 && length >= minLength
}

/** How many matches there are, as it is written: "1000+" when the cap was hit. */
export const formatSearchHighlightTotal = (count: number, limited: boolean) =>
  limited ? `${count}+` : String(count)

export interface SearchHighlightPosition {
  index: number
  count: number
  limited: boolean
}

/** The Count's text. */
export function getSearchHighlightCountText(
  labels: Partial<SearchHighlightLabels> | undefined,
  { index, count, limited }: SearchHighlightPosition,
) {
  const { noResults, count: text } = getSearchHighlightLabels(labels)
  if (count === 0) return noResults
  return formatPaginationLabel(text, {
    current: index + 1,
    total: formatSearchHighlightTotal(count, limited),
  })
}

/** What is announced once typing pauses. */
export function getSearchHighlightResultsText(
  labels: Partial<SearchHighlightLabels> | undefined,
  { count, limited }: Omit<SearchHighlightPosition, 'index'>,
) {
  const { noResults, results } = getSearchHighlightLabels(labels)
  if (count === 0) return noResults
  return formatPaginationLabel(typeof results === 'function' ? results(count) : results, {
    total: formatSearchHighlightTotal(count, limited),
  })
}

/** What a step announces: the position and the text around the match. */
export function getSearchHighlightAnnouncement(
  labels: Partial<SearchHighlightLabels> | undefined,
  { index, count, limited }: SearchHighlightPosition,
  context: string,
) {
  const { announcement } = getSearchHighlightLabels(labels)
  const current = index + 1
  const total = formatSearchHighlightTotal(count, limited)
  return typeof announcement === 'function'
    ? announcement(current, total, context)
    : formatPaginationLabel(announcement, { current, total, context })
}

/**
 * The match `direction` leads to, `-1` when there is none. The one after a match that is still
 * folded (`isFolded`) is the match itself: a step on opens it instead of passing it.
 */
export function getSearchHighlightStep(
  index: number,
  count: number,
  direction: 1 | -1,
  loop: boolean,
  isFolded = false,
) {
  if (count === 0) return -1
  if (isFolded && direction === 1) return index
  if (index < 0) return direction === 1 ? 0 : count - 1
  const next = index + direction
  if (next >= 0 && next < count) return next
  if (!loop) return -1
  return direction === 1 ? 0 : count - 1
}

/** The first match `isAtOrAfter` a place, in order; the last one when all are before it. */
export function getSearchHighlightNearest<T>(
  matches: readonly T[],
  isAtOrAfter: (match: T) => boolean,
) {
  let low = 0
  let high = matches.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (isAtOrAfter(matches[middle])) high = middle
    else low = middle + 1
  }
  return Math.min(low, matches.length - 1)
}

/**
 * The match of a rendered row that stands for the `ordinal`-th match of its data: the same one, or
 * the nearest when the row renders fewer; `-1` when it renders none.
 */
export const getSearchHighlightOrdinal = (ordinal: number, rendered: number) =>
  Math.min(ordinal, rendered - 1)
