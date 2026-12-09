'use client'
import type * as React from 'react'
import { tourParts } from '../root/TourRoot'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * A heading that names the tour's popup.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourTitle = tourParts.Title as unknown as React.ForwardRefExoticComponent<
  Omit<TourTitle.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface TourTitleState {}

export interface TourTitleProps extends BaseUIComponentProps<
  'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6',
  TourTitleState
> {}

export namespace TourTitle {
  export type State = TourTitleState
  export type Props = TourTitleProps
}
