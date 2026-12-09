'use client'
import type * as React from 'react'
import { menuParts } from '../root/MenuRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'

const MenuBackdropPart = menuParts.Backdrop

/**
 * An overlay displayed beneath the menu popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuBackdrop = MenuBackdropPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuBackdrop.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MenuBackdropState {
  /**
   * Whether the menu is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface MenuBackdropProps extends BaseUIComponentProps<'div', MenuBackdropState> {}

export namespace MenuBackdrop {
  export type State = MenuBackdropState
  export type Props = MenuBackdropProps
}
