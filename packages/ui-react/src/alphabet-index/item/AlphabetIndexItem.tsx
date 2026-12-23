'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { alphabetIndexParts } from '../root/AlphabetIndexRoot'

/**
 * A letter. It scrolls to its Section, and is `aria-current` while the reader is there.
 * Renders a `<button>` element.
 */
export const AlphabetIndexItem =
  alphabetIndexParts.Item as unknown as React.ForwardRefExoticComponent<
    Omit<AlphabetIndexItem.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface AlphabetIndexItemState {
  /**
   * Whether the reader is in the section of the letter.
   */
  active: boolean
  /**
   * Whether no name is under the letter.
   */
  disabled: boolean
}

export interface AlphabetIndexItemProps extends BaseUIComponentProps<
  'button',
  AlphabetIndexItemState
> {
  /**
   * The letter: the `value` of the Section it scrolls to.
   */
  value: string
  /**
   * Whether no name is under the letter. The arrow keys skip it, and a pointer on it goes to the next
   * enabled letter.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace AlphabetIndexItem {
  export type State = AlphabetIndexItemState
  export type Props = AlphabetIndexItemProps
}
