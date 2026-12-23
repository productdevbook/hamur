'use client'
import type * as React from 'react'
import type {
  BaseUIComponentProps,
  Side,
  Align,
  UseAnchorPositioningSharedParameters,
} from '../../internals/primitive-popup'
import { parts } from '../parts'

/**
 * Positions the tooltip against the Text.
 * Renders a `<div>` element.
 */
export const TruncatedTextPositioner =
  parts.Positioner as unknown as React.ForwardRefExoticComponent<
    Omit<TruncatedTextPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface TruncatedTextPositionerState {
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

export interface TruncatedTextPositionerProps
  extends
    UseAnchorPositioningSharedParameters,
    BaseUIComponentProps<'div', TruncatedTextPositionerState> {}

export namespace TruncatedTextPositioner {
  export type State = TruncatedTextPositionerState
  export type Props = TruncatedTextPositionerProps
}
