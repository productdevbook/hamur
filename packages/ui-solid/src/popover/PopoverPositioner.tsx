import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnchorPositioningProps, PartProps } from '../internals/primitive-popup'
import { parts } from './PopoverRoot'

export interface PopoverPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  instant: string | undefined
}

export interface PopoverPositionerProps
  extends PartProps<PopoverPositionerState>, AnchorPositioningProps {
  [attribute: string]: any
}

/**
 * Positions the popover against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverPositioner(props: PopoverPositionerProps): JSX.Element {
  return createComponent(parts.Positioner, props as never)
}
