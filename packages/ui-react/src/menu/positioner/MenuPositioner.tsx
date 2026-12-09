'use client'
import type * as React from 'react'
import { menuParts } from '../root/MenuRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  Side,
  Align,
  UseAnchorPositioningSharedParameters,
} from '../../internals/useAnchorPositioning'

const MenuPositionerPart = menuParts.Positioner

/**
 * Positions the menu popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuPositioner = MenuPositionerPart as unknown as React.ForwardRefExoticComponent<
  Omit<MenuPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface MenuPositionerState {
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
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether the component is nested.
   */
  nested: boolean
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: string | undefined
}

export interface MenuPositionerProps
  extends
    Omit<UseAnchorPositioningSharedParameters, 'side' | 'align'>,
    BaseUIComponentProps<'div', MenuPositionerState> {
  /**
   * How to align the popup relative to the specified side.
   *
   * Submenus and menubars default to `'start'`.
   * @default 'center'
   */
  align?: UseAnchorPositioningSharedParameters['align'] | undefined
  /**
   * Which side of the anchor element to align the popup against.
   * May automatically change to avoid collisions.
   *
   * Submenus and vertical menubars default to `'inline-end'`.
   * @default 'bottom'
   */
  side?: UseAnchorPositioningSharedParameters['side'] | undefined
}

export namespace MenuPositioner {
  export type State = MenuPositionerState
  export type Props = MenuPositionerProps
}
