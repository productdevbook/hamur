'use client'
import type * as React from 'react'
import { tourParts, useTourText } from '../root/TourRoot'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

/**
 * A button that shows the next step. On the last step it finishes the tour.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourNext = function TourNext(props: TourNext.Props) {
  const children = useTourText('next', props.children)
  return <tourParts.Next {...props}>{children}</tourParts.Next>
} as unknown as React.ForwardRefExoticComponent<
  Omit<TourNext.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface TourNextState {
  /**
   * Whether the shown step is the last, where the button finishes the tour.
   */
  last: boolean
}

export interface TourNextProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TourNextState> {}

export namespace TourNext {
  export type State = TourNextState
  export type Props = TourNextProps
}
