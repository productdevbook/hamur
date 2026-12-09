'use client'
import type * as React from 'react'
import { tourParts } from '../root/TourRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'

/**
 * The dim layer, with the hole cut out of it.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourBackdrop = tourParts.Backdrop as unknown as React.ForwardRefExoticComponent<
  Omit<TourBackdrop.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TourBackdropState {
  /**
   * Whether the tour is open.
   */
  open: boolean
  /**
   * Whether the shown step is centered.
   */
  centered: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TourBackdropProps extends BaseUIComponentProps<'div', TourBackdropState> {}

export namespace TourBackdrop {
  export type State = TourBackdropState
  export type Props = TourBackdropProps
}
