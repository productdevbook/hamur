'use client'
import type * as React from 'react'
import { tourParts, useTourText } from '../root/TourRoot'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * The shown step's position, "2 of 5" by default.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourProgress = function TourProgress(props: TourProgress.Props) {
  const children = useTourText('progress', props.children)
  return <tourParts.Progress {...props}>{children}</tourParts.Progress>
} as unknown as React.ForwardRefExoticComponent<
  Omit<TourProgress.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface TourProgressState {
  /**
   * The shown step's index.
   */
  index: number
  /**
   * The number of steps.
   */
  count: number
  /**
   * Whether the shown step is the first.
   */
  first: boolean
  /**
   * Whether the shown step is the last.
   */
  last: boolean
}

export interface TourProgressProps extends BaseUIComponentProps<'span', TourProgressState> {}

export namespace TourProgress {
  export type State = TourProgressState
  export type Props = TourProgressProps
}
