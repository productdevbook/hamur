'use client'
import type * as React from 'react'
import { tourParts } from '../root/TourRoot'
import type { Align, Side } from '../../internals/useAnchorPositioning'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * Displays an element positioned against the target. Not rendered for a centered step.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourArrow = tourParts.Arrow as unknown as React.ForwardRefExoticComponent<
  Omit<TourArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TourArrowState {
  /**
   * Whether the tour is open.
   */
  open: boolean
  /**
   * The side of the target the popup is placed on.
   */
  side: Side
  /**
   * The alignment of the popup relative to the target.
   */
  align: Align
  /**
   * Whether the arrow cannot be centered on the target.
   */
  uncentered: boolean
}

export interface TourArrowProps extends BaseUIComponentProps<'div', TourArrowState> {}

export namespace TourArrow {
  export type State = TourArrowState
  export type Props = TourArrowProps
}
