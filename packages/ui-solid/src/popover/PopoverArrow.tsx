import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopoverRoot'

export interface PopoverArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface PopoverArrowProps extends PartProps<PopoverArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the popover anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverArrow(props: PopoverArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}
