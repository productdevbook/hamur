import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './TooltipRoot'

export interface TooltipPopupState {
  open: boolean
  side: string
  align: string
  instant: 'delay' | 'dismiss' | 'focus' | undefined
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface TooltipPopupProps extends PartProps<TooltipPopupState> {
  [attribute: string]: any
}

/**
 * A container for the tooltip contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipPopup(props: TooltipPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}
