import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ComboboxGroupLabel } from '../combobox/ComboboxGroupLabel'
import { useSpotlightCommand } from './useSpotlightCommand'
import type { PartProps } from '../internals/primitive-popup'

export interface SpotlightGroupLabelState {}

export interface SpotlightGroupLabelProps extends PartProps<SpotlightGroupLabelState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 */
export function SpotlightGroupLabel(props: SpotlightGroupLabelProps): JSX.Element {
  useSpotlightCommand()
  return createComponent(ComboboxGroupLabel, props as never)
}
