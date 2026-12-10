'use client'
import type * as React from 'react'
import type { Align, Side } from '../../internals/useAnchorPositioning'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useInPositioner } from '../item/NavigationMenuItemContext'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

function NavigationMenuArrowPart(props: NavigationMenuArrow.Props) {
  useInPositioner()
  return usePart(useNavigationMenuInstance(), 'arrow', props as never, 'div')
}

/**
 * Displays an element pointing toward the navigation menu's current anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuArrow =
  NavigationMenuArrowPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface NavigationMenuArrowState {
  /**
   * Whether the popup is currently open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the arrow cannot be centered on the anchor.
   */
  uncentered: boolean
}

export interface NavigationMenuArrowProps extends BaseUIComponentProps<
  'div',
  NavigationMenuArrowState
> {}

export namespace NavigationMenuArrow {
  export type State = NavigationMenuArrowState
  export type Props = NavigationMenuArrowProps
}
