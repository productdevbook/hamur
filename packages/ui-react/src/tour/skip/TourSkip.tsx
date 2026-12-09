'use client'
import type * as React from 'react'
import { tourParts, useTourText } from '../root/TourRoot'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

/**
 * A button that ends the tour for good, as opposed to closing it for now.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourSkip = function TourSkip(props: TourSkip.Props) {
  const children = useTourText('skip', props.children)
  return <tourParts.Skip {...props}>{children}</tourParts.Skip>
} as unknown as React.ForwardRefExoticComponent<
  Omit<TourSkip.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface TourSkipState {}

export interface TourSkipProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TourSkipState> {}

export namespace TourSkip {
  export type State = TourSkipState
  export type Props = TourSkipProps
}
