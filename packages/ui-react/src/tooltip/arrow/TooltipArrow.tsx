'use client'
import type * as React from 'react'
import { tooltipPrimitive, tooltipTags } from '@hamur/ui-dom/tooltip'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, Side, Align } from '../../internals/primitive-popup'

/**
 * Displays an element positioned against the tooltip anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export const TooltipArrow = anchoredPopupParts(tooltipPrimitive, tooltipTags, 'Tooltip')
  .Arrow as unknown as React.ForwardRefExoticComponent<
  Omit<TooltipArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TooltipArrowState {
  /**
   * Whether the tooltip is currently open.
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
  /**
   * Whether transitions should be skipped.
   */
  instant: 'delay' | 'dismiss' | 'focus' | undefined
}

export interface TooltipArrowProps extends BaseUIComponentProps<'div', TooltipArrowState> {}

export namespace TooltipArrow {
  export type State = TooltipArrowState
  export type Props = TooltipArrowProps
}
