import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './ComboboxRoot'

export interface ComboboxBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface ComboboxBackdropProps extends PartProps<ComboboxBackdropState> {
  [attribute: string]: any
}

/**
 * An overlay displayed beneath the combobox popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxBackdrop(props: ComboboxBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
