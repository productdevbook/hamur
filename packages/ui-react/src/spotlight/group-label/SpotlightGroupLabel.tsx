'use client'
import type * as React from 'react'
import { ComboboxGroupLabel } from '../../combobox/group-label/ComboboxGroupLabel'
import { spotlightCommandPart } from '../popup/spotlightCommandPart'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 */
export const SpotlightGroupLabel = spotlightCommandPart(
  ComboboxGroupLabel,
) as unknown as SpotlightGroupLabel

export interface SpotlightGroupLabel {
  (
    componentProps: SpotlightGroupLabelProps & React.RefAttributes<HTMLDivElement>,
  ): React.JSX.Element
}

export interface SpotlightGroupLabelState {}

export interface SpotlightGroupLabelProps extends BaseUIComponentProps<
  'div',
  SpotlightGroupLabelState
> {}

export namespace SpotlightGroupLabel {
  export type State = SpotlightGroupLabelState
  export type Props = SpotlightGroupLabelProps
}
