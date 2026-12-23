'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, Side, Align } from '../../internals/primitive-popup'
import { parts } from '../parts'

/**
 * Displays an element positioned against the Text.
 * Renders a `<div>` element.
 */
export const TruncatedTextArrow = parts.Arrow as unknown as React.ForwardRefExoticComponent<
  Omit<TruncatedTextArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TruncatedTextArrowState {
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
}

export interface TruncatedTextArrowProps extends BaseUIComponentProps<
  'div',
  TruncatedTextArrowState
> {}

export namespace TruncatedTextArrow {
  export type State = TruncatedTextArrowState
  export type Props = TruncatedTextArrowProps
}
