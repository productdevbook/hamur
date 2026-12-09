import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './MenuRoot'

export interface MenuViewportState {
  /** The direction from which the popup was activated. */
  activationDirection: string | undefined
  /** Whether the viewport is currently transitioning between contents. */
  transitioning: boolean
  /** The instant type of the menu. */
  instant: string | undefined
}

export interface MenuViewportProps extends PartProps<MenuViewportState> {
  [attribute: string]: any
}

/**
 * A viewport for displaying content transitions.
 * This component is only required if one popup can be opened by multiple triggers, its content
 * changes based on the trigger and switching between them is animated.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuViewport(props: MenuViewportProps): JSX.Element {
  return createComponent(parts.Viewport, props as never)
}
