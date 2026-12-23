import type {
  StoriesChangeEventDetails,
  StoriesChangeReason,
  StoriesCompleteEventDetails,
  StoriesCompleteReason,
  StoriesItemSeenEventDetails,
  StoriesLabels,
  StoriesMutedChangeEventDetails,
  StoriesMutedChangeReason,
  StoriesPlayingChangeEventDetails,
  StoriesPlayingChangeReason,
  StoriesStartReachedEventDetails,
  StoriesStartReachedReason,
} from '@hamur/ui-core'
import { storiesPrimitive, storiesTags } from '@hamur/ui-dom/stories'
import type { StoriesActions } from '@hamur/ui-dom/stories'
import { createParts } from '../primitive'

export type { StoriesLabels }

export interface StoriesRootState {
  /** Whether the items play, held or not. */
  playing: boolean
  /** Whether playing is held by a press, focus, loading, a hidden page or being off the screen. */
  paused: boolean
  /** Whether a press has become a hold. */
  held: boolean
  /** Whether the current item's images or media are not ready. */
  loading: boolean
  /** Whether the media is muted. */
  muted: boolean
}
export interface StoriesProgressState {}
export interface StoriesProgressSegmentState {
  /** The index of the item the segment stands for, 0-based. */
  index: number
  /** Whether its item is the current one. */
  active: boolean
  /** Whether its item is before the current one. */
  complete: boolean
}
export interface StoriesAutoplayControlState {
  /** Whether the items play. */
  playing: boolean
}
export interface StoriesMuteButtonState {
  /** Whether the media is muted. */
  muted: boolean
}
export interface StoriesViewportState {}
export interface StoriesItemState {
  /** The index of the item, 0-based. */
  index: number
  /** Whether it is the current item. */
  active: boolean
}
export interface StoriesPreviousState {}
export interface StoriesNextState {}

export type StoriesRootChangeEventReason = StoriesChangeReason
export type StoriesRootChangeEventDetails = StoriesChangeEventDetails
export type StoriesRootPlayingChangeEventReason = StoriesPlayingChangeReason
export type StoriesRootPlayingChangeEventDetails = StoriesPlayingChangeEventDetails
export type StoriesRootMutedChangeEventReason = StoriesMutedChangeReason
export type StoriesRootMutedChangeEventDetails = StoriesMutedChangeEventDetails
export type StoriesRootItemSeenEventDetails = StoriesItemSeenEventDetails
export type StoriesRootCompleteEventReason = StoriesCompleteReason
export type StoriesRootCompleteEventDetails = StoriesCompleteEventDetails
export type StoriesRootStartReachedEventReason = StoriesStartReachedReason
export type StoriesRootStartReachedEventDetails = StoriesStartReachedEventDetails
export type StoriesRootActions = StoriesActions

const parts = createParts(storiesPrimitive, storiesTags)

/**
 * Groups all parts of one group of stories and plays them. Name it with `aria-label` or
 * `aria-labelledby`.
 * Renders a `<div>` element.
 */
export const StoriesRoot = parts.Root

/**
 * The row of ProgressSegments, hidden from assistive technology: each Item's name has the
 * position.
 * Renders a `<div>` element.
 */
export const StoriesProgress = parts.Progress

/**
 * The bar of one item.
 * Renders a `<div>` element.
 */
export const StoriesProgressSegment = parts.ProgressSegment

/**
 * Stops and starts the stories; named by what pressing it does. Render it first, so it is the
 * first Tab stop.
 * Renders a `<button>` element.
 */
export const StoriesAutoplayControl = parts.AutoplayControl

/**
 * Turns the sound off and on; named by what pressing it does.
 * Renders a `<button>` element.
 */
export const StoriesMuteButton = parts.MuteButton

/**
 * Holds the Items, and announces a new one while the stories do not play. Pressing and holding
 * it pauses the current item.
 * Renders a `<div>` element.
 */
export const StoriesViewport = parts.Viewport

/**
 * One item, named "Story 2 of 5"; `hidden` while it is not the current one. It lasts as long as
 * the first `video` or `audio` in it, else for `duration`.
 * Renders a `<div>` element.
 */
export const StoriesItem = parts.Item

/**
 * The zone that goes to the previous item, or starts the first one over. Pressing and holding it
 * pauses the current item instead. Render it beside the Viewport, not around content.
 * Renders a `<button>` element.
 */
export const StoriesPrevious = parts.Previous

/**
 * The zone that goes to the next item. Pressing and holding it pauses the current item instead.
 * Render it beside the Viewport, not around content.
 * Renders a `<button>` element.
 */
export const StoriesNext = parts.Next

export const Stories = {
  Root: StoriesRoot,
  Progress: StoriesProgress,
  ProgressSegment: StoriesProgressSegment,
  AutoplayControl: StoriesAutoplayControl,
  MuteButton: StoriesMuteButton,
  Viewport: StoriesViewport,
  Item: StoriesItem,
  Previous: StoriesPrevious,
  Next: StoriesNext,
}
