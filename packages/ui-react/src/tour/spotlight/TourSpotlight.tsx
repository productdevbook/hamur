'use client'
import type * as React from 'react'
import { tourParts } from '../root/TourRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'

/**
 * A box at the hole, for a ring around the target. Not rendered while the step has no hole.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourSpotlight = tourParts.Spotlight as unknown as React.ForwardRefExoticComponent<
  Omit<TourSpotlight.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TourSpotlightState {
  /**
   * Whether the tour is open.
   */
  open: boolean
  /**
   * Whether the last move came from scroll, resize or layout rather than a step change.
   */
  instant: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TourSpotlightProps extends BaseUIComponentProps<'div', TourSpotlightState> {}

export namespace TourSpotlight {
  export type State = TourSpotlightState
  export type Props = TourSpotlightProps
}
