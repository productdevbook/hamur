'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

function NavigationMenuLinkPart(props: NavigationMenuLink.Props) {
  return usePart(useNavigationMenuInstance(), 'link', props as never, 'a')
}

/**
 * A link in the navigation menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuLink =
  NavigationMenuLinkPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuLink.Props, 'ref'> & React.RefAttributes<HTMLAnchorElement>
  >

export interface NavigationMenuLinkState {
  /**
   * Whether the link is the currently active page.
   */
  active: boolean
}

export interface NavigationMenuLinkProps extends BaseUIComponentProps<
  'a',
  NavigationMenuLinkState,
  React.ComponentPropsWithRef<'a'>
> {
  /**
   * Whether the link is the currently active page.
   * @default false
   */
  active?: boolean | undefined
  /**
   * Whether to close the navigation menu when the link is clicked.
   * @default false
   */
  closeOnClick?: boolean | undefined
}

export namespace NavigationMenuLink {
  export type State = NavigationMenuLinkState
  export type Props = NavigationMenuLinkProps
}
