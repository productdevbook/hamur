import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './MenuRoot'

export interface MenuBackdropState {
  /** Whether the menu is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface MenuBackdropProps extends PartProps<MenuBackdropState> {
  [attribute: string]: any
}

/**
 * An overlay displayed beneath the menu popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuBackdrop(props: MenuBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
