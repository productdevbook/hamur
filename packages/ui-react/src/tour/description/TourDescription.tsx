'use client'
import type * as React from 'react'
import { tourParts } from '../root/TourRoot'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * A paragraph that describes the tour's popup and the step's target.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourDescription = tourParts.Description as unknown as React.ForwardRefExoticComponent<
  Omit<TourDescription.Props, 'ref'> & React.RefAttributes<HTMLParagraphElement>
>

export interface TourDescriptionState {}

export interface TourDescriptionProps extends BaseUIComponentProps<'p', TourDescriptionState> {}

export namespace TourDescription {
  export type State = TourDescriptionState
  export type Props = TourDescriptionProps
}
