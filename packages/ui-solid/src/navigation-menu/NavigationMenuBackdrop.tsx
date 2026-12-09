import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './NavigationMenuRoot'

export interface NavigationMenuBackdropState {
  /** If `true`, the popup is open. */
  open: boolean
  /** The transition status of the popup. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface NavigationMenuBackdropProps extends PartProps<NavigationMenuBackdropState> {
  [attribute: string]: any
}

/**
 * An overlay displayed beneath the navigation menu popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuBackdrop(props: NavigationMenuBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
