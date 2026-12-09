'use client'
import * as React from 'react'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import type { Align, Side } from '../../internals/useAnchorPositioning'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { usePart } from '../../internals/primitive'
import { useInPositioner } from '../item/NavigationMenuItemContext'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

function NavigationMenuPopupPart(props: NavigationMenuPopup.Props) {
  const instance = useNavigationMenuInstance()
  useInPositioner()
  const element = usePart(instance, 'popup', props as never, 'nav')
  React.useEffect(
    () => (awakeApi(instance) as NavigationMenuRuntime | undefined)?.committed(),
    [element, instance],
  )
  return element
}

/**
 * A container for the navigation menu contents.
 * Renders a `<nav>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuPopup =
  NavigationMenuPopupPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuPopup.Props, 'ref'> & React.RefAttributes<HTMLElement>
  >

export interface NavigationMenuPopupState {
  /**
   * If `true`, the popup is open.
   */
  open: boolean
  /**
   * The transition status of the popup.
   */
  transitionStatus: TransitionStatus
  /**
   * The side of the anchor the popup is positioned on.
   */
  side: Side
  /**
   * The alignment of the popup relative to the anchor.
   */
  align: Align
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
}

export interface NavigationMenuPopupProps extends BaseUIComponentProps<
  'nav',
  NavigationMenuPopupState
> {}

export namespace NavigationMenuPopup {
  export type State = NavigationMenuPopupState
  export type Props = NavigationMenuPopupProps
}
