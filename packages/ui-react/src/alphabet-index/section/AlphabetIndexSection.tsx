'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { alphabetIndexParts } from '../root/AlphabetIndexRoot'

/**
 * The heading and the names under one letter. A letter pressed with the keyboard moves focus here.
 * Renders a `<div>` element.
 */
export const AlphabetIndexSection =
  alphabetIndexParts.Section as unknown as React.ForwardRefExoticComponent<
    Omit<AlphabetIndexSection.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface AlphabetIndexSectionState {
  /**
   * Whether the reader is in this section.
   */
  active: boolean
}

export interface AlphabetIndexSectionProps extends BaseUIComponentProps<
  'div',
  AlphabetIndexSectionState
> {
  /**
   * The letter of the section: the `value` of its Item.
   */
  value: string
}

export namespace AlphabetIndexSection {
  export type State = AlphabetIndexSectionState
  export type Props = AlphabetIndexSectionProps
}
