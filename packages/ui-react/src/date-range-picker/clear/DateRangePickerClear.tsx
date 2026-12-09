'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'

/**
 * Clears both inputs, including a partly typed one. It is out of the tab order: Backspace clears a
 * segment from the keyboard.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Date Range Picker](https://base-ui.com/react/components/date-range-picker)
 */
export const DateRangePickerClear = function DateRangePickerClear(
  componentProps: DateRangePickerClear.Props,
) {
  return usePart(usePickerInstance(), 'clear', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<DateRangePickerClear.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface DateRangePickerClearState {
  /**
   * Whether no segment has a value.
   */
  empty: boolean
  /**
   * Whether the picker is disabled.
   */
  disabled: boolean
}

export interface DateRangePickerClearProps extends BaseUIComponentProps<
  'button',
  DateRangePickerClearState
> {}

export namespace DateRangePickerClear {
  export type State = DateRangePickerClearState
  export type Props = DateRangePickerClearProps
}
