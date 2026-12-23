import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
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
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const storiesParts = createParts(storiesPrimitive, storiesTags)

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

/**
 * Groups all parts of one group of stories and plays them. Name it with `aria-label` or
 * `aria-labelledby`.
 * Renders a `<div>` element.
 */
export function StoriesRoot(props: StoriesRootProps): JSX.Element {
  return createComponent(storiesParts.Root, props as never)
}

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

export interface StoriesRootProps
  extends
    PartProps<StoriesRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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

export namespace StoriesRoot {
  export type State = StoriesRootState
  export type Props = StoriesRootProps
}

/**
 * The row of ProgressSegments, hidden from assistive technology: each Item's name has the
 * position.
 * Renders a `<div>` element.
 */
export function StoriesProgress(props: StoriesProgressProps): JSX.Element {
  return createComponent(storiesParts.Progress, props as never)
}

export interface StoriesProgressState {}

export interface StoriesProgressProps
  extends
    PartProps<StoriesProgressState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace StoriesProgress {
  export type State = StoriesProgressState
  export type Props = StoriesProgressProps
}

/**
 * The bar of one item.
 * Renders a `<div>` element.
 */
export function StoriesProgressSegment(props: StoriesProgressSegmentProps): JSX.Element {
  return createComponent(storiesParts.ProgressSegment, props as never)
}

export interface StoriesProgressSegmentState {
  /** The index of the item the segment stands for, 0-based. */
  index: number
  /** Whether its item is the current one. */
  active: boolean
  /** Whether its item is before the current one. */
  complete: boolean
}

export interface StoriesProgressSegmentProps
  extends
    PartProps<StoriesProgressSegmentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The index of the item the segment stands for, 0-based.
   */
  index: number
}

export namespace StoriesProgressSegment {
  export type State = StoriesProgressSegmentState
  export type Props = StoriesProgressSegmentProps
}

/**
 * Stops and starts the stories; named by what pressing it does. Render it first, so it is the
 * first Tab stop.
 * Renders a `<button>` element.
 */
export function StoriesAutoplayControl(props: StoriesAutoplayControlProps): JSX.Element {
  return createComponent(storiesParts.AutoplayControl, props as never)
}

export interface StoriesAutoplayControlState {
  /** Whether the items play. */
  playing: boolean
}

export interface StoriesAutoplayControlProps
  extends
    PartProps<StoriesAutoplayControlState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace StoriesAutoplayControl {
  export type State = StoriesAutoplayControlState
  export type Props = StoriesAutoplayControlProps
}

/**
 * Turns the sound off and on; named by what pressing it does.
 * Renders a `<button>` element.
 */
export function StoriesMuteButton(props: StoriesMuteButtonProps): JSX.Element {
  return createComponent(storiesParts.MuteButton, props as never)
}

export interface StoriesMuteButtonState {
  /** Whether the media is muted. */
  muted: boolean
}

export interface StoriesMuteButtonProps
  extends
    PartProps<StoriesMuteButtonState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace StoriesMuteButton {
  export type State = StoriesMuteButtonState
  export type Props = StoriesMuteButtonProps
}

/**
 * Holds the Items, and announces a new one while the stories do not play. Pressing and holding
 * it pauses the current item.
 * Renders a `<div>` element.
 */
export function StoriesViewport(props: StoriesViewportProps): JSX.Element {
  return createComponent(storiesParts.Viewport, props as never)
}

export interface StoriesViewportState {}

export interface StoriesViewportProps
  extends
    PartProps<StoriesViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace StoriesViewport {
  export type State = StoriesViewportState
  export type Props = StoriesViewportProps
}

/**
 * One item, named "Story 2 of 5"; `hidden` while it is not the current one. It lasts as long as
 * the first `video` or `audio` in it, else for `duration`.
 * Renders a `<div>` element.
 */
export function StoriesItem(props: StoriesItemProps): JSX.Element {
  return createComponent(storiesParts.Item, props as never)
}

export interface StoriesItemState {
  /** The index of the item, 0-based. */
  index: number
  /** Whether it is the current item. */
  active: boolean
}

export interface StoriesItemProps
  extends
    PartProps<StoriesItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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

export namespace StoriesItem {
  export type State = StoriesItemState
  export type Props = StoriesItemProps
}

/**
 * The zone that goes to the previous item, or starts the first one over. Pressing and holding it
 * pauses the current item instead. Render it beside the Viewport, not around content.
 * Renders a `<button>` element.
 */
export function StoriesPrevious(props: StoriesPreviousProps): JSX.Element {
  return createComponent(storiesParts.Previous, props as never)
}

export interface StoriesPreviousState {}

export interface StoriesPreviousProps
  extends
    PartProps<StoriesPreviousState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace StoriesPrevious {
  export type State = StoriesPreviousState
  export type Props = StoriesPreviousProps
}

/**
 * The zone that goes to the next item. Pressing and holding it pauses the current item instead.
 * Render it beside the Viewport, not around content.
 * Renders a `<button>` element.
 */
export function StoriesNext(props: StoriesNextProps): JSX.Element {
  return createComponent(storiesParts.Next, props as never)
}

export interface StoriesNextState {}

export interface StoriesNextProps
  extends
    PartProps<StoriesNextState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace StoriesNext {
  export type State = StoriesNextState
  export type Props = StoriesNextProps
}
