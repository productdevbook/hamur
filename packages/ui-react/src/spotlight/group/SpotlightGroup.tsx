'use client'
import type * as React from 'react'
import { ComboboxGroup } from '../../combobox/group/ComboboxGroup'
import { spotlightCommandPart } from '../popup/spotlightCommandPart'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * Groups related commands with the corresponding label.
 * Renders a `<div>` element.
 */
export const SpotlightGroup = spotlightCommandPart(ComboboxGroup) as unknown as SpotlightGroup

export interface SpotlightGroup {
  (componentProps: SpotlightGroupProps & React.RefAttributes<HTMLDivElement>): React.JSX.Element
}

export interface SpotlightGroupState {}

export interface SpotlightGroupProps extends BaseUIComponentProps<'div', SpotlightGroupState> {
  /**
   * Items to be rendered within this group.
   * When provided, child `Collection` components will use these items.
   */
  items?: readonly any[] | undefined
}

export namespace SpotlightGroup {
  export type State = SpotlightGroupState
  export type Props = SpotlightGroupProps
}
