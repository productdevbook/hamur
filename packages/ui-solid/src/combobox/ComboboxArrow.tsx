import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './ComboboxRoot'

export interface ComboboxArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface ComboboxArrowProps extends PartProps<ComboboxArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the combobox anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxArrow(props: ComboboxArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}
