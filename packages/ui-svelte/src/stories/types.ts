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
import type { StoriesActions } from '@hamur/ui-dom/stories'
import type { PartProps } from '../internals/primitive.svelte'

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
export type StoriesRootLabels = StoriesLabels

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

export interface StoriesRootProps extends PartProps<StoriesRootState> {
  /**
   * The number of items. The items are named, and the last one is known, from it.
   */
  count: number
  /**
   * The index of the current item, 0-based. Use when controlled.
   */
  value?: number | undefined
  /**
   * The index of the item shown when the component is initially rendered, such as the first one
   * that was not seen. Use when uncontrolled.
   * @default 0
   */
  defaultValue?: number | undefined
  /**
   * Whether the items play and advance. Use when controlled.
   */
  playing?: boolean | undefined
  /**
   * Whether the items play when the component is initially rendered. Under
   * `prefers-reduced-motion: reduce` they start stopped. Use when uncontrolled.
   * @default true
   */
  defaultPlaying?: boolean | undefined
  /**
   * Whether every `video` and `audio` in the Root is muted. Use when controlled.
   */
  muted?: boolean | undefined
  /**
   * Whether the media is muted when the component is initially rendered. Browsers block media
   * with sound before the user has pressed something. Use when uncontrolled.
   * @default true
   */
  defaultMuted?: boolean | undefined
  /**
   * The time an item without a video or audio is shown, in milliseconds.
   * @default 5000
   */
  duration?: number | undefined
  /**
   * Event handler called when the current item changes.
   */
  onValueChange?: ((value: number, eventDetails: StoriesRootChangeEventDetails) => void) | undefined
  /**
   * Event handler called when playing starts or stops. A hold does not call it.
   */
  onPlayingChange?:
    | ((playing: boolean, eventDetails: StoriesRootPlayingChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the MuteButton is pressed, or when the browser blocked sound.
   */
  onMutedChange?:
    | ((muted: boolean, eventDetails: StoriesRootMutedChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called once per item, when it is on the screen and loaded.
   */
  onItemSeen?: ((index: number, eventDetails: StoriesRootItemSeenEventDetails) => void) | undefined
  /**
   * Event handler called when the last item ends, or when Next is pressed on it.
   */
  onComplete?: ((eventDetails: StoriesRootCompleteEventDetails) => void) | undefined
  /**
   * Event handler called when Previous is pressed on the first item, which then starts over.
   */
  onStartReached?: ((eventDetails: StoriesRootStartReachedEventDetails) => void) | undefined
  /**
   * The texts, in English by default. `{index}` and `{count}` are replaced in `item`.
   */
  labels?: Partial<StoriesLabels> | undefined
  /**
   * A ref to imperative actions: `play()`, `pause()`, `previous()`, `next()` and `restart()`.
   */
  actionsRef?: { current: StoriesRootActions | null } | undefined
}

export interface StoriesProgressState {}

export interface StoriesProgressProps extends PartProps<StoriesProgressState> {}

export interface StoriesProgressSegmentState {
  /** The index of the item the segment stands for, 0-based. */
  index: number
  /** Whether its item is the current one. */
  active: boolean
  /** Whether its item is before the current one. */
  complete: boolean
}

export interface StoriesProgressSegmentProps extends PartProps<StoriesProgressSegmentState> {
  /**
   * The index of the item the segment stands for, 0-based.
   */
  index: number
}

export interface StoriesAutoplayControlState {
  /** Whether the items play. */
  playing: boolean
}

export interface StoriesAutoplayControlProps extends PartProps<StoriesAutoplayControlState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface StoriesMuteButtonState {
  /** Whether the media is muted. */
  muted: boolean
}

export interface StoriesMuteButtonProps extends PartProps<StoriesMuteButtonState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface StoriesViewportState {}

export interface StoriesViewportProps extends PartProps<StoriesViewportState> {}

export interface StoriesItemState {
  /** The index of the item, 0-based. */
  index: number
  /** Whether it is the current item. */
  active: boolean
}

export interface StoriesItemProps extends PartProps<StoriesItemState> {
  /**
   * The index of the item, 0-based.
   */
  index: number
  /**
   * The time the item is shown, in milliseconds. Overrides the Root's. A video or audio ends
   * after it, or at its own end if that comes first.
   */
  duration?: number | undefined
}

export interface StoriesPreviousState {}

export interface StoriesPreviousProps extends PartProps<StoriesPreviousState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface StoriesNextState {}

export interface StoriesNextProps extends PartProps<StoriesNextState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}
