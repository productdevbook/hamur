'use client'
import type * as React from 'react'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, Side, Align } from '../../internals/primitive-popup'

/**
 * Displays an element positioned against the popconfirm anchor.
 * Renders a `<div>` element.
 */
export const PopconfirmArrow = anchoredPopupParts(popconfirmPrimitive, popconfirmTags, 'Popconfirm')
  .Arrow as unknown as React.ForwardRefExoticComponent<
  Omit<PopconfirmArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PopconfirmArrowState {
  /**
   * Whether the popconfirm is currently open.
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

export interface PopconfirmArrowProps extends BaseUIComponentProps<'div', PopconfirmArrowState> {}

export namespace PopconfirmArrow {
  export type State = PopconfirmArrowState
  export type Props = PopconfirmArrowProps
}
