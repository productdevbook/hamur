'use client'
import type * as React from 'react'
import { getPickerAnchor } from '@hamur/ui-dom/picker-primitive'
import { PopoverPositioner } from '../../popover/positioner/PopoverPositioner'
import type {
  PopoverPositionerProps,
  PopoverPositionerState,
} from '../../popover/positioner/PopoverPositioner'
import { useSelect } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'

/**
 * Positions the popup against the control (the field and the trigger together).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export const DatePickerPositioner = function DatePickerPositioner(
  componentProps: DatePickerPositioner.Props,
) {
  const instance = usePickerInstance()
  const control = useSelect(instance, getPickerAnchor)
  const { anchor, align = 'start', ...elementProps } = componentProps
  return (
    <PopoverPositioner anchor={anchor ?? control ?? undefined} align={align} {...elementProps} />
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<DatePickerPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DatePickerPositionerState extends PopoverPositionerState {}

export interface DatePickerPositionerProps extends PopoverPositionerProps {
  /**
   * How to align the popup relative to the specified side.
   * The popup lines up with the start of the control, where the field begins.
   * @default 'start'
   */
  align?: PopoverPositionerProps['align']
}

export namespace DatePickerPositioner {
  export type State = DatePickerPositionerState
  export type Props = DatePickerPositionerProps
}
