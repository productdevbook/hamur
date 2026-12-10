import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './TooltipRoot'

export interface TooltipViewportState {
  activationDirection: string | undefined
  transitioning: boolean
  instant: 'delay' | 'dismiss' | 'focus' | undefined
}

export interface TooltipViewportProps extends PartProps<TooltipViewportState> {
  [attribute: string]: any
}

/**
 * A viewport for displaying content transitions.
 * This component is only required if one popup can be opened by multiple triggers, its content
 * changes based on the trigger and switching between them is animated.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipViewport(props: TooltipViewportProps): JSX.Element {
  return createComponent(parts.Viewport, props as never)
}
