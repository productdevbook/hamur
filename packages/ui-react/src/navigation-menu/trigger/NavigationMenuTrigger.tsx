'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useNavigationMenuItemContext } from '../item/NavigationMenuItemContext'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

function NavigationMenuTriggerPart(props: NavigationMenuTrigger.Props) {
  const { value } = useNavigationMenuItemContext()
  return usePart(useNavigationMenuInstance(), 'trigger', { ...props, partKey: value }, 'button')
}

/**
 * Opens the navigation menu popup when hovered or clicked, revealing the
 * associated content.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuTrigger =
  NavigationMenuTriggerPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface NavigationMenuTriggerState {
  /**
   * If `true`, the popup is open and the item is active.
   */
  open: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface NavigationMenuTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', NavigationMenuTriggerState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace NavigationMenuTrigger {
  export type State = NavigationMenuTriggerState
  export type Props = NavigationMenuTriggerProps
}
