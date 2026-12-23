'use client'
import type * as React from 'react'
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
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const storiesParts = createParts(storiesPrimitive, storiesTags)

/**
 * Groups all parts of one group of stories and plays them. Name it with `aria-label` or
 * `aria-labelledby`.
 * Renders a `<div>` element.
 */
export const StoriesRoot = storiesParts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<StoriesRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface StoriesRootProps extends BaseUIComponentProps<'div', StoriesRootState> {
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
  onValueChange?:
    | ((value: number, eventDetails: StoriesRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when playing starts or stops. A hold does not call it.
   */
  onPlayingChange?:
    | ((playing: boolean, eventDetails: StoriesRoot.PlayingChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the MuteButton is pressed, or when the browser blocked sound.
   */
  onMutedChange?:
    | ((muted: boolean, eventDetails: StoriesRoot.MutedChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called once per item, when it is on the screen and loaded.
   */
  onItemSeen?: ((index: number, eventDetails: StoriesRoot.ItemSeenEventDetails) => void) | undefined
  /**
   * Event handler called when the last item ends, or when Next is pressed on it.
   */
  onComplete?: ((eventDetails: StoriesRoot.CompleteEventDetails) => void) | undefined
  /**
   * Event handler called when Previous is pressed on the first item, which then starts over.
   */
  onStartReached?: ((eventDetails: StoriesRoot.StartReachedEventDetails) => void) | undefined
  /**
   * The texts, in English by default. `{index}` and `{count}` are replaced in `item`.
   */
  labels?: Partial<StoriesLabels> | undefined
  /**
   * A ref to imperative actions: `play()`, `pause()`, `previous()`, `next()` and `restart()`.
   */
  actionsRef?: React.RefObject<StoriesRoot.Actions | null> | undefined
}

export namespace StoriesRoot {
  export type State = StoriesRootState
  export type Props = StoriesRootProps
  export type ChangeEventReason = StoriesRootChangeEventReason
  export type ChangeEventDetails = StoriesRootChangeEventDetails
  export type PlayingChangeEventReason = StoriesRootPlayingChangeEventReason
  export type PlayingChangeEventDetails = StoriesRootPlayingChangeEventDetails
  export type MutedChangeEventReason = StoriesRootMutedChangeEventReason
  export type MutedChangeEventDetails = StoriesRootMutedChangeEventDetails
  export type ItemSeenEventDetails = StoriesRootItemSeenEventDetails
  export type CompleteEventReason = StoriesRootCompleteEventReason
  export type CompleteEventDetails = StoriesRootCompleteEventDetails
  export type StartReachedEventReason = StoriesRootStartReachedEventReason
  export type StartReachedEventDetails = StoriesRootStartReachedEventDetails
  export type Actions = StoriesRootActions
  export type Labels = StoriesRootLabels
}
