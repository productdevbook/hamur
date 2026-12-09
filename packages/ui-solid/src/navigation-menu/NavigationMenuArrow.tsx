import { createComponent, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { Within } from '../internals/primitive-popup'
import { parts } from './NavigationMenuRoot'

export interface NavigationMenuArrowState {
  /** Whether the popup is currently open. */
  open: boolean
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the arrow cannot be centered on the anchor. */
  uncentered: boolean
}

export interface NavigationMenuArrowProps extends PartProps<NavigationMenuArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element pointing toward the navigation menu's current anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuArrow(props: NavigationMenuArrowProps): JSX.Element {
  if (useContext(Within) !== 'positioner') {
    throw new Error(
      'Base UI: NavigationMenuPositionerContext is missing. ' +
        'NavigationMenuPositioner parts must be placed within <NavigationMenu.Positioner>.',
    )
  }
  return createComponent(parts.Arrow, props as never)
}
