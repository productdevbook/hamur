'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { storiesParts } from '../root/StoriesRoot'

/**
 * Holds the Items, and announces a new one while the stories do not play. Pressing and holding
 * it pauses the current item.
 * Renders a `<div>` element.
 */
export const StoriesViewport = storiesParts.Viewport as unknown as React.ForwardRefExoticComponent<
  Omit<StoriesViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface StoriesViewportState {}

export interface StoriesViewportProps extends BaseUIComponentProps<'div', StoriesViewportState> {}

export namespace StoriesViewport {
  export type State = StoriesViewportState
  export type Props = StoriesViewportProps
}

/**
 * One item, named "Story 2 of 5"; `hidden` while it is not the current one. It lasts as long as
 * the first `video` or `audio` in it, else for `duration`.
 * Renders a `<div>` element.
 */
export const StoriesItem = storiesParts.Item as unknown as React.ForwardRefExoticComponent<
  Omit<StoriesItem.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface StoriesItemState {
  /** The index of the item, 0-based. */
  index: number
  /** Whether it is the current item. */
  active: boolean
}

export interface StoriesItemProps extends BaseUIComponentProps<'div', StoriesItemState> {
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
