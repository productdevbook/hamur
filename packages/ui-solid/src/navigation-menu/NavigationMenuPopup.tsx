import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './NavigationMenuRoot'

export interface NavigationMenuPopupState {
  /** If `true`, the popup is open. */
  open: boolean
  /** The transition status of the popup. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** The side of the anchor the popup is positioned on. */
  side: string
  /** The alignment of the popup relative to the anchor. */
  align: string
  /** Whether the anchor element is hidden. */
  anchorHidden: boolean
}

export interface NavigationMenuPopupProps extends PartProps<NavigationMenuPopupState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A container for the navigation menu contents.
 * Renders a `<nav>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuPopup(props: NavigationMenuPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}
