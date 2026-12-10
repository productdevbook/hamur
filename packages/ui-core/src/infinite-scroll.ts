import type { ChangeEventDetails } from './events'
import type { Props, StateAttributesMapping } from './props'
import { formatTagListLabel } from './tag-list'

export type InfiniteScrollSide = 'start' | 'end'
export type InfiniteScrollSideStatus = 'idle' | 'loading' | 'error' | 'ended'
export type InfiniteScrollMode = 'auto' | 'manual'
export type InfiniteScrollOrientation = 'vertical' | 'horizontal'
export type InfiniteScrollLoadReason =
  | 'scroll'
  | 'focus-in'
  | 'keyboard'
  | 'trigger-press'
  | 'imperative-action'

export interface InfiniteScrollLoadDetails extends ChangeEventDetails<InfiniteScrollLoadReason> {
  side: InfiniteScrollSide
  signal: AbortSignal
}

export interface InfiniteScrollActions {
  loadMore(side?: InfiniteScrollSide): void
  reset(): void
}

export interface InfiniteScrollLabels {
  loading: string
  loaded: string
  error: string
  end: string
}

export type InfiniteScrollAnnouncementKind = keyof InfiniteScrollLabels

export const DEFAULT_INFINITE_SCROLL_LABELS: InfiniteScrollLabels = {
  loading: 'Loading more items',
  loaded: 'Items loaded: {count}',
  error: 'Could not load more items',
  end: 'No more items',
}

export const INFINITE_SCROLL_DEFAULT_THRESHOLD = 300
export const INFINITE_SCROLL_FOCUS_EDGE = 3
export const INFINITE_SCROLL_LOADING_STATUS_DELAY = 1000

export const INFINITE_SCROLL_SIDES: readonly InfiniteScrollSide[] = ['start', 'end']

/** Row 14: loading, else error, else ended, else idle. */
export function getInfiniteScrollSideStatus(side: {
  hasMore: boolean
  loading: boolean
  error: boolean
}): InfiniteScrollSideStatus {
  if (side.loading) {
    return 'loading'
  }
  if (side.error) {
    return 'error'
  }
  return side.hasMore ? 'idle' : 'ended'
}

const AUTOMATIC_REASONS: readonly string[] = ['scroll', 'focus-in', 'keyboard']

/** Whether a load is automatic: it follows the mode and the cap. */
export function isInfiniteScrollAutomaticReason(reason: InfiniteScrollLoadReason) {
  return AUTOMATIC_REASONS.includes(reason)
}

/**
 * Whether a load for `reason` may start (rows 17, 20 to 24, 26, 36). A Trigger press and
 * `loadMore` ignore the mode and the cap and retry an error; the automatic reasons need an idle
 * side in `auto` mode that is not paused.
 */
export function shouldInfiniteScrollLoad(options: {
  status: InfiniteScrollSideStatus
  mode: InfiniteScrollMode
  paused: boolean
  disabled: boolean
  reason: InfiniteScrollLoadReason
}) {
  const { status, mode, paused, disabled, reason } = options
  if (disabled || status === 'loading' || status === 'ended') {
    return false
  }
  if (isInfiniteScrollAutomaticReason(reason)) {
    return status === 'idle' && mode === 'auto' && !paused
  }
  return true
}

export interface InfiniteScrollKeySide {
  status: InfiniteScrollSideStatus
  /** `auto` mode, not paused and not disabled: a key at the edge loads. */
  automatic: boolean
  /** The side has a Trigger to focus. */
  hasTrigger: boolean
}

export type InfiniteScrollKeyAction =
  | { type: 'focus'; index: number }
  | { type: 'load'; side: InfiniteScrollSide }
  | { type: 'trigger'; side: InfiniteScrollSide }
  | { type: 'stay' }
  | { type: 'after' }
  | { type: 'before' }

/**
 * What a key on the Feed does from the Article at `index` of `count` (rows 26 to 28), `null` when
 * the key is not handled. At an edge: an idle automatic side loads, an idle manual or paused side
 * and a failed side focus their Trigger, a loading side keeps focus, an ended side is not handled.
 */
export function getInfiniteScrollKeyAction(options: {
  key: string
  ctrlKey: boolean
  altKey: boolean
  metaKey: boolean
  shiftKey: boolean
  index: number
  count: number
  sides: Record<InfiniteScrollSide, InfiniteScrollKeySide>
}): InfiniteScrollKeyAction | null {
  const { key, ctrlKey, altKey, metaKey, shiftKey, index, count, sides } = options
  if (altKey || metaKey || shiftKey) {
    return null
  }
  if (ctrlKey) {
    if (key === 'End') {
      return { type: 'after' }
    }
    if (key === 'Home') {
      return { type: 'before' }
    }
    return null
  }
  if (key !== 'PageDown' && key !== 'PageUp') {
    return null
  }
  const forward = key === 'PageDown'
  const next = index + (forward ? 1 : -1)
  if (next >= 0 && next < count) {
    return { type: 'focus', index: next }
  }
  const side: InfiniteScrollSide = forward ? 'end' : 'start'
  const { status, automatic, hasTrigger } = sides[side]
  if (status === 'ended') {
    return null
  }
  if (status === 'loading') {
    return { type: 'stay' }
  }
  if (status === 'idle' && automatic) {
    return { type: 'load', side }
  }
  return hasTrigger ? { type: 'trigger', side } : null
}

/** Whether the Article at `index` of `count` is one of the last (end) or first (start) three. */
export function isInfiniteScrollFocusEdge(
  index: number,
  count: number,
  side: InfiniteScrollSide,
  edge = INFINITE_SCROLL_FOCUS_EDGE,
) {
  if (index < 0 || index >= count) {
    return false
  }
  return side === 'end' ? index >= count - edge : index < edge
}

/** Row 9: `totalCount`, else `itemCount`, else the mounted count. */
export function getInfiniteScrollSetSize(options: {
  totalCount: number | undefined
  itemCount: number | undefined
  mounted: number
}) {
  return options.totalCount ?? options.itemCount ?? options.mounted
}

export interface InfiniteScrollRect {
  top: number
  bottom: number
  left: number
  right: number
}

/**
 * How far a side's Sentinel is beyond the scroller's visible edge on the axis, in px (negative once
 * it is inside). Rectangles, not scroll offsets, so RTL needs only `rtl` (row 32).
 */
export function getInfiniteScrollEdgeDistance(options: {
  side: InfiniteScrollSide
  orientation: InfiniteScrollOrientation
  rtl: boolean
  sentinel: InfiniteScrollRect
  scroller: InfiniteScrollRect
}) {
  const { side, orientation, rtl, sentinel, scroller } = options
  if (orientation === 'vertical') {
    return side === 'end' ? sentinel.top - scroller.bottom : scroller.top - sentinel.bottom
  }
  const towardRight = (side === 'end') !== rtl
  return towardRight ? sentinel.left - scroller.right : scroller.left - sentinel.right
}

/** The `rootMargin` that wakes a side's observer `threshold` px before its Sentinel shows. */
export function getInfiniteScrollRootMargin(
  orientation: InfiniteScrollOrientation,
  threshold: number,
) {
  const margin = `${Math.max(0, threshold)}px`
  return orientation === 'vertical' ? `${margin} 0px` : `0px ${margin}`
}

export function getInfiniteScrollAnnouncement(
  kind: InfiniteScrollAnnouncementKind,
  labels: InfiniteScrollLabels,
  values: { count?: number } = {},
) {
  return formatTagListLabel(labels[kind], values)
}

export interface InfiniteScrollRootState {
  loading: boolean
  empty: boolean
  disabled: boolean
}

export interface InfiniteScrollFeedState {
  loading: boolean
}

export interface InfiniteScrollArticleState {
  index: number | undefined
}

export interface InfiniteScrollSentinelState {
  side: InfiniteScrollSide
  status: InfiniteScrollSideStatus
  paused: boolean
}

export interface InfiniteScrollTriggerState {
  side: InfiniteScrollSide
  loading: boolean
  disabled: boolean
}

export interface InfiniteScrollStatePartState {
  side: InfiniteScrollSide
}

function booleanAttribute(name: string) {
  return (value: boolean): Record<string, string> | null => (value ? { [name]: '' } : null)
}

const sideAttribute = (side: InfiniteScrollSide) => ({ 'data-side': side })

export const infiniteScrollRootStateAttributes: StateAttributesMapping<InfiniteScrollRootState> = {
  loading: booleanAttribute('data-loading'),
  empty: booleanAttribute('data-empty'),
  disabled: booleanAttribute('data-disabled'),
}

export const infiniteScrollFeedStateAttributes: StateAttributesMapping<InfiniteScrollFeedState> = {
  loading: booleanAttribute('data-loading'),
}

export const infiniteScrollArticleStateAttributes: StateAttributesMapping<InfiniteScrollArticleState> =
  {
    index: (index) => (index == null ? null : { 'data-index': String(index) }),
  }

export const infiniteScrollSentinelStateAttributes: StateAttributesMapping<InfiniteScrollSentinelState> =
  {
    side: sideAttribute,
    status: (status) => ({ 'data-status': status }),
    paused: booleanAttribute('data-paused'),
  }

export const infiniteScrollTriggerStateAttributes: StateAttributesMapping<InfiniteScrollTriggerState> =
  {
    side: sideAttribute,
    loading: booleanAttribute('data-loading'),
    disabled: booleanAttribute('data-disabled'),
  }

export const infiniteScrollStatePartStateAttributes: StateAttributesMapping<InfiniteScrollStatePartState> =
  {
    side: sideAttribute,
  }

/** Row 6: `role="feed"`, `aria-busy="true"` only while loading. */
export function getInfiniteScrollFeedAriaProps(options: { busy: boolean }): Props {
  return { role: 'feed', 'aria-busy': options.busy ? 'true' : undefined }
}

/** Row 7, from what render knows: the index and a count the app gave. */
export function getInfiniteScrollArticleAriaProps(options: {
  index: number | undefined
  setSize: number | undefined
}): Props {
  return {
    'aria-posinset': options.index == null ? undefined : options.index + 1,
    'aria-setsize': options.setSize,
  }
}

export const INFINITE_SCROLL_FEED_CHILD_WARNING =
  'InfiniteScroll.Feed has a child that is neither an InfiniteScroll.Article nor a ' +
  'role="presentation" wrapper. A feed holds only articles, so screen readers skip or misread ' +
  'it. Render each item as an InfiniteScroll.Article.'

export const INFINITE_SCROLL_SENTINEL_IN_FEED_WARNING =
  'InfiniteScroll.Sentinel is rendered inside InfiniteScroll.Feed. A feed holds only articles, so ' +
  'its loading and end states are misread. Place the Sentinel before or after the Feed.'

export const INFINITE_SCROLL_END_SENTINEL_BEFORE_WARNING =
  'InfiniteScroll.Sentinel side="end" is rendered before InfiniteScroll.Feed. It loads the end ' +
  'side, so it must follow what it loads. Place it after the Feed.'

export const INFINITE_SCROLL_UNLABELED_ARTICLE_WARNING =
  'InfiniteScroll.Article has neither aria-label nor aria-labelledby. Screen readers announce ' +
  'articles by their names when moving through a feed. Point aria-labelledby at its title.'

export const INFINITE_SCROLL_VIRTUALIZER_COUNT_WARNING =
  'A Virtualizer inside InfiniteScroll.Feed mounts only some of the loaded items, but the Root ' +
  'has no itemCount. The set size, the focus edges and the announcements would count the mounted ' +
  'rows. Pass itemCount with the number of loaded items.'

export const INFINITE_SCROLL_VIRTUALIZER_SCROLLER_WARNING =
  'A Virtualizer inside InfiniteScroll.Feed is its own scroller, so the Sentinels outside the ' +
  'Feed never move. Set its scrollElement to a scroller outside the Feed.'

export function getInfiniteScrollNoEdgeWarning(side: InfiniteScrollSide) {
  const prop = side === 'end' ? 'hasMore' : 'hasMoreStart'
  return (
    `InfiniteScroll side="${side}" has ${prop} but neither an InfiniteScroll.Sentinel nor an ` +
    'InfiniteScroll.Trigger for that side, so nothing can load it. Render a Sentinel for the side.'
  )
}

export const INFINITE_SCROLL_UNNAMED_TRIGGER_WARNING =
  'InfiniteScroll.Trigger has no text and no aria-label or aria-labelledby, so screen readers ' +
  'announce an unnamed button. Give it visible text such as "Load more".'
