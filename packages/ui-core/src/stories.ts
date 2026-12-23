import type { ChangeEventDetails } from './events'
import { REASONS } from './events'
import { formatPaginationLabel } from './pagination'
import type { RotationEvent, RotationState } from './rotation'
import { mergeTagListLabels } from './tag-list'

/**
 * The pure decisions of Stories: the defaults and texts, the current item and where a step goes,
 * how long an item lasts, when it plays, and the development warnings. The rules that start and
 * stop it are `rotation.ts`. Nothing here reads the DOM or the clock.
 */

export const STORIES_DEFAULTS = {
  value: 0,
  playing: true,
  muted: true,
  /** In ms. */
  duration: 5000,
}

/** On the ProgressSegment of the current item: how much of it has passed, from 0 to 1. */
export const STORIES_PROGRESS = '--stories-progress'

export interface StoriesLabels {
  /** The AutoplayControl while playing. */
  pause: string
  /** The AutoplayControl while stopped. */
  play: string
  /** The MuteButton while there is sound. */
  mute: string
  /** The MuteButton while muted. */
  unmute: string
  previous: string
  next: string
  /** An Item's name; `{index}` is its number, from 1, and `{count}` how many there are. */
  item: string
  /** The Root's `aria-roledescription`. */
  roleDescription: string
}

export const DEFAULT_STORIES_LABELS: StoriesLabels = {
  pause: 'Pause',
  play: 'Play',
  mute: 'Mute',
  unmute: 'Unmute',
  previous: 'Previous story',
  next: 'Next story',
  item: 'Story {index} of {count}',
  roleDescription: 'stories',
}

/** `labels` over the English defaults; an `undefined` override is ignored. */
export function getStoriesLabels(labels: Partial<StoriesLabels> | undefined): StoriesLabels {
  return mergeTagListLabels(DEFAULT_STORIES_LABELS, labels)
}

/** An Item's name, from its 0-based index. */
export function getStoriesItemName(
  labels: Partial<StoriesLabels> | undefined,
  index: number,
  count: number,
) {
  return formatPaginationLabel(getStoriesLabels(labels).item, { index: index + 1, count })
}

export type StoriesChangeReason =
  | typeof REASONS.autoplay
  | typeof REASONS.previousPress
  | typeof REASONS.nextPress
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction

export type StoriesPlayingChangeReason =
  | typeof REASONS.autoplayPress
  | typeof REASONS.focusIn
  | typeof REASONS.initial
  | typeof REASONS.autoplay
  | typeof REASONS.imperativeAction

export type StoriesMutedChangeReason = typeof REASONS.triggerPress | typeof REASONS.autoplay

export type StoriesCompleteReason = Exclude<StoriesChangeReason, typeof REASONS.previousPress>

export type StoriesStartReachedReason = Exclude<
  StoriesChangeReason,
  typeof REASONS.nextPress | typeof REASONS.autoplay
>

export type StoriesChangeEventDetails = ChangeEventDetails<StoriesChangeReason>
export type StoriesPlayingChangeEventDetails = ChangeEventDetails<StoriesPlayingChangeReason>
export type StoriesMutedChangeEventDetails = ChangeEventDetails<StoriesMutedChangeReason>

export interface StoriesItemSeenEventDetails {
  reason: typeof REASONS.none
  event: Event
}

export interface StoriesCompleteEventDetails {
  reason: StoriesCompleteReason
  event: Event
}

export interface StoriesStartReachedEventDetails {
  reason: StoriesStartReachedReason
  event: Event
}

const toCount = (count: number) => (count > 0 && count < Infinity ? Math.floor(count) : 0)

/** The current item: `value` as an index within `count`, `0` with no items. */
export function getStoriesIndex(value: number, count: number) {
  const last = Math.max(0, toCount(count) - 1)
  return Math.min(last, Math.max(0, Math.floor(value) || 0))
}

export type StoriesDirection = 'previous' | 'next'

export type StoriesStep =
  | { type: 'go'; value: number }
  /** Next on the last item. */
  | { type: 'complete' }
  /** Previous on the first item, which starts over. */
  | { type: 'restart' }
  | { type: 'none' }

export function getStoriesStep(
  direction: StoriesDirection,
  index: number,
  count: number,
): StoriesStep {
  const total = toCount(count)
  if (total === 0) return { type: 'none' }
  if (direction === 'next') {
    return index + 1 < total ? { type: 'go', value: index + 1 } : { type: 'complete' }
  }
  return index > 0 ? { type: 'go', value: index - 1 } : { type: 'restart' }
}

/** Where an arrow key steps, `null` for another key. */
export function getStoriesKeyDirection(key: string, rtl: boolean): StoriesDirection | null {
  if (key === 'ArrowRight') return rtl ? 'previous' : 'next'
  if (key === 'ArrowLeft') return rtl ? 'next' : 'previous'
  return null
}

const isDuration = (ms: number | undefined): ms is number =>
  ms !== undefined && ms > 0 && ms < Infinity

/** How long an item without media lasts, in ms: its own `duration`, the Root's, the default. */
export function getStoriesDuration(item: number | undefined, root: number | undefined) {
  if (isDuration(item)) return item
  return isDuration(root) ? root : STORIES_DEFAULTS.duration
}

/** When an item that follows its media ends, in ms: at the media's end, or before by `duration`. */
export function getStoriesMediaDuration(media: number, item: number | undefined) {
  return isDuration(item) ? Math.min(media, item) : media
}

/** `elapsed` of `duration` as a number from 0 to 1, to four decimals. */
export function getStoriesProgress(elapsed: number, duration: number) {
  const progress = elapsed / duration
  return Math.round(Math.min(1, Math.max(0, progress || 0)) * 10_000) / 10_000
}

/** What freezes the current item without changing `playing`. */
export interface StoriesHolds {
  /** The pointer is down on the Viewport or a zone. */
  pressed: boolean
  /** The document is hidden. */
  hidden: boolean
  /** No part of the Root is in the browser's viewport. */
  offscreen: boolean
  /** Focus is inside the Viewport. */
  focusWithin: boolean
  /** The item's images, or its media, are not ready. */
  loading: boolean
}

export type StoriesHold = keyof StoriesHolds

export interface StoriesRotation extends StoriesHolds {
  userStarted: boolean
}

export const STORIES_ROTATION: StoriesRotation = {
  pressed: false,
  hidden: false,
  offscreen: false,
  focusWithin: false,
  loading: false,
  userStarted: false,
}

export type StoriesRotationState = StoriesRotation & RotationState
export type StoriesRotationEvent = RotationEvent<StoriesHold, never>

export interface StoriesStatus {
  /** Whether the item should play: its media is asked to, though it may still load. */
  active: boolean
  /** Whether time passes. */
  running: boolean
  /** Playing but held (`data-paused`). */
  paused: boolean
  /** The Viewport's `aria-live`. */
  ariaLive: 'off' | 'polite'
}

/**
 * `ended` is the last item's end, where nothing plays while `playing` stays. The live region is
 * silent from one item to the next, so also while the next one loads or a tap is under way.
 */
export function getStoriesStatus(
  rotation: StoriesRotation,
  playing: boolean,
  ended: boolean,
): StoriesStatus {
  const { pressed, hidden, offscreen, focusWithin, loading } = rotation
  const on = playing && !ended
  const active = on && !pressed && !hidden && !offscreen && !focusWithin
  const running = active && !loading
  return {
    active,
    running,
    paused: on && !running,
    ariaLive: on && !focusWithin ? 'off' : 'polite',
  }
}

export const STORIES_CONTROL_WARNING =
  'Stories: no AutoplayControl is rendered, so users cannot stop the stories from advancing: ' +
  'holding the screen needs a pointer (WCAG 2.2.2 Pause, Stop, Hide). Render a ' +
  '<Stories.AutoplayControl> inside <Stories.Root>.'

export const STORIES_LOOP_WARNING =
  'Stories: a video or audio has `loop`, so it never ends and its item does not advance. ' +
  'Remove `loop` from the media.'
