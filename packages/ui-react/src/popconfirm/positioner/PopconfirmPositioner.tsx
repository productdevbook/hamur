'use client'
import type * as React from 'react'
import { popconfirmPrimitive, popconfirmTags } from '@hamur/ui-dom/popconfirm'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type {
  BaseUIComponentProps,
  Side,
  Align,
  UseAnchorPositioningSharedParameters,
} from '../../internals/primitive-popup'

/**
 * Positions the popconfirm against the trigger.
 * Renders a `<div>` element.
 */
export const PopconfirmPositioner = anchoredPopupParts(
  popconfirmPrimitive,
  popconfirmTags,
  'Popconfirm',
).Positioner as unknown as React.ForwardRefExoticComponent<
  Omit<PopconfirmPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PopconfirmPositionerState {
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
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: string | undefined
}

export interface PopconfirmPositionerProps
  extends
    UseAnchorPositioningSharedParameters,
    BaseUIComponentProps<'div', PopconfirmPositionerState> {}

export namespace PopconfirmPositioner {
  export type State = PopconfirmPositionerState
  export type Props = PopconfirmPositionerProps
}
