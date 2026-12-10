import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './TooltipRoot'

export interface TooltipArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
  instant: 'delay' | 'dismiss' | 'focus' | undefined
}

export interface TooltipArrowProps extends PartProps<TooltipArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the tooltip anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipArrow(props: TooltipArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}
