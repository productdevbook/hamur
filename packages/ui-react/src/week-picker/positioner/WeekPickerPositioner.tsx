'use client'
import * as React from 'react'
import { PopoverPositioner } from '../../popover/positioner/PopoverPositioner'
import type {
  PopoverPositionerProps,
  PopoverPositionerState,
} from '../../popover/positioner/PopoverPositioner'

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Week Picker](https://base-ui.com/react/components/week-picker)
 */
export const WeekPickerPositioner = React.forwardRef(function WeekPickerPositioner(
  componentProps: WeekPickerPositioner.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const { align = 'start', ...elementProps } = componentProps
  return <PopoverPositioner align={align} {...elementProps} ref={forwardedRef} />
})

export interface WeekPickerPositionerState extends PopoverPositionerState {}

export interface WeekPickerPositionerProps extends PopoverPositionerProps {
  /**
   * How to align the popup relative to the specified side.
   * @default 'start'
   */
  align?: PopoverPositionerProps['align']
}

export namespace WeekPickerPositioner {
  export type State = WeekPickerPositionerState
  export type Props = WeekPickerPositionerProps
}
