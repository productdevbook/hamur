'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { alphabetIndexParts } from '../root/AlphabetIndexRoot'

/**
 * The strip of letters: a vertical toolbar with one tab stop. A pointer that slides over it scrolls to
 * each letter it reaches. Renders a `<div>` element.
 */
export const AlphabetIndexList =
  alphabetIndexParts.List as unknown as React.ForwardRefExoticComponent<
    Omit<AlphabetIndexList.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface AlphabetIndexListState {
  /**
   * Whether a pointer is down on the List.
   */
  scrubbing: boolean
}

export interface AlphabetIndexListProps extends BaseUIComponentProps<
  'div',
  AlphabetIndexListState
> {}

export namespace AlphabetIndexList {
  export type State = AlphabetIndexListState
  export type Props = AlphabetIndexListProps
}
