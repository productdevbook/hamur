'use client'
import type * as React from 'react'
import { tooltipPrimitive, tooltipTags } from '@hamur/ui-dom/tooltip'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type {
  BaseUIComponentProps,
  Side,
  Align,
  TransitionStatus,
} from '../../internals/primitive-popup'

/**
 * A container for the tooltip contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export const TooltipPopup = anchoredPopupParts(tooltipPrimitive, tooltipTags, 'Tooltip')
  .Popup as unknown as React.ForwardRefExoticComponent<
  Omit<TooltipPopup.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TooltipPopupState {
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
   * Whether transitions should be skipped.
   */
  instant: 'delay' | 'focus' | 'dismiss' | undefined
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TooltipPopupProps extends BaseUIComponentProps<'div', TooltipPopupState> {}

export namespace TooltipPopup {
  export type State = TooltipPopupState
  export type Props = TooltipPopupProps
}
