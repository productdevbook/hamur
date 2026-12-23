'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { storiesParts } from '../root/StoriesRoot'

/**
 * The row of ProgressSegments, hidden from assistive technology: each Item's name has the
 * position.
 * Renders a `<div>` element.
 */
export const StoriesProgress = storiesParts.Progress as unknown as React.ForwardRefExoticComponent<
  Omit<StoriesProgress.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface StoriesProgressState {}

export interface StoriesProgressProps extends BaseUIComponentProps<'div', StoriesProgressState> {}

export namespace StoriesProgress {
  export type State = StoriesProgressState
  export type Props = StoriesProgressProps
}

/**
 * The bar of one item.
 * Renders a `<div>` element.
 */
export const StoriesProgressSegment =
  storiesParts.ProgressSegment as unknown as React.ForwardRefExoticComponent<
    Omit<StoriesProgressSegment.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface StoriesProgressSegmentState {
  /** The index of the item the segment stands for, 0-based. */
  index: number
  /** Whether its item is the current one. */
  active: boolean
  /** Whether its item is before the current one. */
  complete: boolean
}

export interface StoriesProgressSegmentProps extends BaseUIComponentProps<
  'div',
  StoriesProgressSegmentState
> {
  /**
   * The index of the item the segment stands for, 0-based.
   */
  index: number
}

export namespace StoriesProgressSegment {
  export type State = StoriesProgressSegmentState
  export type Props = StoriesProgressSegmentProps
}
