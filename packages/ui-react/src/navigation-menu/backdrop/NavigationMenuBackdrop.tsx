'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { usePart } from '../../internals/primitive'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

function NavigationMenuBackdropPart(props: NavigationMenuBackdrop.Props) {
  return usePart(useNavigationMenuInstance(), 'backdrop', props as never, 'div')
}

/**
 * A backdrop for the navigation menu popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuBackdrop =
  NavigationMenuBackdropPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuBackdrop.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface NavigationMenuBackdropState {
  /**
   * If `true`, the popup is open.
   */
  open: boolean
  /**
   * The transition status of the popup.
   */
  transitionStatus: TransitionStatus
}

export interface NavigationMenuBackdropProps extends BaseUIComponentProps<
  'div',
  NavigationMenuBackdropState
> {}

export namespace NavigationMenuBackdrop {
  export type State = NavigationMenuBackdropState
  export type Props = NavigationMenuBackdropProps
}
