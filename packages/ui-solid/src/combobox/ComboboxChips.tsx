import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './ComboboxRoot'

export interface ComboboxChipsState {}

export interface ComboboxChipsProps extends PartProps<ComboboxChipsState> {
  [attribute: string]: any
}

/**
 * A container for the chips in a multiselectable input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxChips(props: ComboboxChipsProps): JSX.Element {
  return createComponent(parts.Chips, props as never)
}
