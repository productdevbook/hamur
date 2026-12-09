'use client'
import type * as React from 'react'
import { tourParts, useTourText } from '../root/TourRoot'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

/**
 * A button that closes the tour.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourClose = function TourClose(props: TourClose.Props) {
  const children = useTourText('close', props.children)
  return <tourParts.Close {...props}>{children}</tourParts.Close>
} as unknown as React.ForwardRefExoticComponent<
  Omit<TourClose.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface TourCloseState {}

export interface TourCloseProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TourCloseState> {}

export namespace TourClose {
  export type State = TourCloseState
  export type Props = TourCloseProps
}
