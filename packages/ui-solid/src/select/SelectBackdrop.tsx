import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SelectRoot'

export interface SelectBackdropState {
  /** Whether the select popup is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface SelectBackdropProps extends PartProps<SelectBackdropState> {
  [attribute: string]: any
}

/**
 * An overlay displayed beneath the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectBackdrop(props: SelectBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
