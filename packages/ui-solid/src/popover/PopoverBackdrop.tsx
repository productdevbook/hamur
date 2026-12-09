import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopoverRoot'

export interface PopoverBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface PopoverBackdropProps extends PartProps<PopoverBackdropState> {
  [attribute: string]: any
}

/**
 * An overlay displayed beneath the popover.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverBackdrop(props: PopoverBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
