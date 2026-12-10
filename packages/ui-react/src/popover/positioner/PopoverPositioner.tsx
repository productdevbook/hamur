'use client'
import type * as React from 'react'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type {
  BaseUIComponentProps,
  Side,
  Align,
  UseAnchorPositioningSharedParameters,
} from '../../internals/primitive-popup'

/**
 * Positions the popover against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export const PopoverPositioner = anchoredPopupParts(popoverPrimitive, popoverTags, 'Popover')
  .Positioner as unknown as React.ForwardRefExoticComponent<
  Omit<PopoverPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PopoverPositionerState {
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
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: string | undefined
}

export interface PopoverPositionerProps
  extends
    UseAnchorPositioningSharedParameters,
    BaseUIComponentProps<'div', PopoverPositionerState> {}

export namespace PopoverPositioner {
  export type State = PopoverPositionerState
  export type Props = PopoverPositionerProps
}
