'use client'
import type * as React from 'react'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, Side, Align } from '../../internals/primitive-popup'

/**
 * Displays an element positioned against the popover anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export const PopoverArrow = anchoredPopupParts(popoverPrimitive, popoverTags, 'Popover')
  .Arrow as unknown as React.ForwardRefExoticComponent<
  Omit<PopoverArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PopoverArrowState {
  /**
   * Whether the popover is currently open.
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

export interface PopoverArrowProps extends BaseUIComponentProps<'div', PopoverArrowState> {}

export namespace PopoverArrow {
  export type State = PopoverArrowState
  export type Props = PopoverArrowProps
}
