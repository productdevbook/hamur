'use client'
import type * as React from 'react'
import { tourParts } from '../root/TourRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  Align,
  Side,
  UseAnchorPositioningSharedParameters,
} from '../../internals/useAnchorPositioning'

/**
 * Positions the popup against the shown step's target, or in the middle of the viewport for a
 * centered step.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourPositioner = tourParts.Positioner as unknown as React.ForwardRefExoticComponent<
  Omit<TourPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TourPositionerState {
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
   * Whether the target is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether the shown step is centered.
   */
  centered: boolean
  /**
   * Whether the last move came from scroll, resize or layout rather than a step change.
   */
  instant: boolean
}

export interface TourPositionerProps
  extends
    Omit<UseAnchorPositioningSharedParameters, 'anchor' | 'disableAnchorTracking'>,
    BaseUIComponentProps<'div', TourPositionerState> {
  /**
   * Distance between the target and the popup in pixels. A step's `sideOffset` wins.
   * @default 12
   */
  sideOffset?: UseAnchorPositioningSharedParameters['sideOffset']
}

export namespace TourPositioner {
  export type State = TourPositionerState
  export type Props = TourPositionerProps
}
