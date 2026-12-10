'use client'
import type * as React from 'react'
import { ComboboxList } from '../../combobox/list/ComboboxList'
import { spotlightCommandPart } from '../popup/spotlightCommandPart'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * The list of commands, always shown: a listbox the input controls.
 * Keep `Spotlight.Empty` and `Spotlight.Status` outside it.
 * Renders a `<div>` element.
 */
export const SpotlightList = spotlightCommandPart(ComboboxList) as unknown as SpotlightList

export interface SpotlightList {
  (componentProps: SpotlightListProps & React.RefAttributes<HTMLDivElement>): React.JSX.Element
}

export interface SpotlightListState {
  /**
   * Whether the list is empty.
   */
  empty: boolean
}

export interface SpotlightListProps extends Omit<
  BaseUIComponentProps<'div', SpotlightListState>,
  'children'
> {
  children?: React.ReactNode | ((item: any, index: number) => React.ReactNode)
}

export namespace SpotlightList {
  export type State = SpotlightListState
  export type Props = SpotlightListProps
}
