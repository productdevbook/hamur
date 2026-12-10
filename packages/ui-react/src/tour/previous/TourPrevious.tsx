'use client'
import type * as React from 'react'
import { tourParts, useTourText } from '../root/TourRoot'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

/**
 * A button that shows the previous step. On the first step it is `aria-disabled` and stays
 * focusable.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourPrevious = function TourPrevious(props: TourPrevious.Props) {
  const children = useTourText('previous', props.children)
  return <tourParts.Previous {...props}>{children}</tourParts.Previous>
} as unknown as React.ForwardRefExoticComponent<
  Omit<TourPrevious.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface TourPreviousState {
  /**
   * Whether the shown step is the first, where the button does nothing.
   */
  disabled: boolean
}

export interface TourPreviousProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TourPreviousState> {
  /**
   * Whether the button stays focusable on the first step, where it is disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace TourPrevious {
  export type State = TourPreviousState
  export type Props = TourPreviousProps
}
