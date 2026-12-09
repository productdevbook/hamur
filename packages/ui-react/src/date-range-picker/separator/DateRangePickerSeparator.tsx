'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'

/**
 * The mark between the two inputs ("–"). It is hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Date Range Picker](https://base-ui.com/react/components/date-range-picker)
 */
export const DateRangePickerSeparator = function DateRangePickerSeparator(
  componentProps: DateRangePickerSeparator.Props,
) {
  return usePart(usePickerInstance(), 'separator', componentProps, 'span')
} as unknown as React.ForwardRefExoticComponent<
  Omit<DateRangePickerSeparator.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface DateRangePickerSeparatorState {}

export interface DateRangePickerSeparatorProps extends BaseUIComponentProps<
  'span',
  DateRangePickerSeparatorState
> {}

export namespace DateRangePickerSeparator {
  export type State = DateRangePickerSeparatorState
  export type Props = DateRangePickerSeparatorProps
}
