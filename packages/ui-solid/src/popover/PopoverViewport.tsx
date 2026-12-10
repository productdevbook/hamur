import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopoverRoot'

export interface PopoverViewportState {
  activationDirection: string | undefined
  transitioning: boolean
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
}

export interface PopoverViewportProps extends PartProps<PopoverViewportState> {
  [attribute: string]: any
}

/**
 * A viewport for displaying content transitions.
 * This component is only required if one popup can be opened by multiple triggers, its content
 * changes based on the trigger and switching between them is animated.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverViewport(props: PopoverViewportProps): JSX.Element {
  return createComponent(parts.Viewport, props as never)
}
