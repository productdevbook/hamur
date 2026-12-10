import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnchorPositioningProps, PartProps } from '../internals/primitive-popup'
import { parts } from './TooltipRoot'

export interface TooltipPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  instant: string | undefined
}

export interface TooltipPositionerProps
  extends PartProps<TooltipPositionerState>, AnchorPositioningProps {
  [attribute: string]: any
}

/**
 * Positions the tooltip against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipPositioner(props: TooltipPositionerProps): JSX.Element {
  return createComponent(parts.Positioner, props as never)
}
