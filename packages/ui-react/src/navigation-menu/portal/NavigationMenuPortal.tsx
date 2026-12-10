'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePortalPart } from '../../internals/primitive-popup'
import { NavigationMenuWithinContext } from '../item/NavigationMenuItemContext'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

function NavigationMenuPortalPart(props: NavigationMenuPortal.Props) {
  const children = (
    <NavigationMenuWithinContext.Provider value="portal">
      {props.children}
    </NavigationMenuWithinContext.Provider>
  )
  return usePortalPart(useNavigationMenuInstance(), { ...props, children } as never)
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuPortal =
  NavigationMenuPortalPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuPortal.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface NavigationMenuPortalState {}

export interface NavigationMenuPortalProps extends BaseUIComponentProps<
  'div',
  NavigationMenuPortalState
> {
  /**
   * Whether to keep the portal mounted in the DOM while the popup is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * A parent element to render the portal element into.
   */
  container?:
    | HTMLElement
    | ShadowRoot
    | React.RefObject<HTMLElement | ShadowRoot | null>
    | null
    | undefined
}

export namespace NavigationMenuPortal {
  export type State = NavigationMenuPortalState
  export type Props = NavigationMenuPortalProps
}
