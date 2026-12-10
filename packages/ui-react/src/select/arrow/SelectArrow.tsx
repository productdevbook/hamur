'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { Align, Side } from '../../internals/useAnchorPositioning'
import { selectParts } from '../root/SelectRoot'

/**
 * Displays an element positioned against the select popup anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export const SelectArrow = selectParts.Arrow as unknown as React.ForwardRefExoticComponent<
  Omit<SelectArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SelectArrowState {
  /**
   * Whether the select popup is currently open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side | 'none'
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the arrow cannot be centered on the anchor.
   */
  uncentered: boolean
}

export interface SelectArrowProps extends BaseUIComponentProps<'div', SelectArrowState> {}

export namespace SelectArrow {
  export type State = SelectArrowState
  export type Props = SelectArrowProps
}
