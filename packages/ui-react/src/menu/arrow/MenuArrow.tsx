'use client'
import type * as React from 'react'
import { menuParts } from '../root/MenuRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type { Side, Align } from '../../internals/useAnchorPositioning'

const MenuArrowPart = menuParts.Arrow

/**
 * Displays an element positioned against the menu anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuArrow = MenuArrowPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MenuArrowState {
  /**
   * Whether the menu is currently open.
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

export interface MenuArrowProps extends BaseUIComponentProps<'div', MenuArrowState> {}

export namespace MenuArrow {
  export type State = MenuArrowState
  export type Props = MenuArrowProps
}
