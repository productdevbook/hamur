'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useNavigationMenuItemContext } from '../item/NavigationMenuItemContext'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

function NavigationMenuIconPart(props: NavigationMenuIcon.Props) {
  const { value } = useNavigationMenuItemContext()
  const own = 'children' in props ? props : { children: '▼', ...props }
  return usePart(useNavigationMenuInstance(), 'icon', { ...own, partKey: value }, 'span')
}

/**
 * An icon that indicates that the trigger button opens a menu.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuIcon =
  NavigationMenuIconPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuIcon.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
  >

export interface NavigationMenuIconState {
  /**
   * Whether the navigation menu is open and the item is active.
   */
  open: boolean
}

export interface NavigationMenuIconProps extends BaseUIComponentProps<
  'span',
  NavigationMenuIconState
> {}

export namespace NavigationMenuIcon {
  export type State = NavigationMenuIconState
  export type Props = NavigationMenuIconProps
}
