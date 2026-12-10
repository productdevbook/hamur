'use client'
import type * as React from 'react'
import { tooltipPrimitive, tooltipTags } from '@hamur/ui-dom/tooltip'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type {
  BaseUIComponentProps,
  Side,
  Align,
  UseAnchorPositioningSharedParameters,
} from '../../internals/primitive-popup'

/**
 * Positions the tooltip against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export const TooltipPositioner = anchoredPopupParts(tooltipPrimitive, tooltipTags, 'Tooltip')
  .Positioner as unknown as React.ForwardRefExoticComponent<
  Omit<TooltipPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TooltipPositionerState {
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
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: string | undefined
}

export interface TooltipPositionerProps
  extends
    BaseUIComponentProps<'div', TooltipPositionerState>,
    Omit<UseAnchorPositioningSharedParameters, 'side'> {
  /**
   * Which side of the anchor element to align the popup against.
   * May automatically change to avoid collisions.
   * @default 'top'
   */
  side?: Side | undefined
}

export namespace TooltipPositioner {
  export type State = TooltipPositionerState
  export type Props = TooltipPositionerProps
}
