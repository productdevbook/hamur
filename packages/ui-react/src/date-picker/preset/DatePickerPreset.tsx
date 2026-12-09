'use client'
import type * as React from 'react'
import type { DatePickerUnitPreset } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'

/**
 * A button that sets the value to a date or a range, such as "Last 7 days". The value can be a
 * function of today, which the picker reads from the clock after mount (or from `today`). It closes
 * the popup like a day does.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Date Picker](https://base-ui.com/react/components/date-picker)
 */
export const DatePickerPreset = function DatePickerPreset(componentProps: DatePickerPreset.Props) {
  return usePart(usePickerInstance(), 'preset', componentProps as never, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<DatePickerPreset.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface DatePickerPresetState {
  /**
   * Whether the preset equals the current value.
   */
  selected: boolean
  /**
   * Whether the preset is disabled.
   */
  disabled: boolean
}

export interface DatePickerPresetProps
  extends NativeButtonProps, Omit<BaseUIComponentProps<'button', DatePickerPresetState>, 'value'> {
  /**
   * The value the preset sets, in the picker's unit: a date (`'2026-11-07'`), a month (`'2026-11'`)
   * or a year (`'2026'`), a range of that unit (`{ start, end }`), or a function of today, which it
   * receives in that unit, that returns one. A function preset is disabled until today is known.
   */
  value: DatePickerUnitPreset
}

export namespace DatePickerPreset {
  export type State = DatePickerPresetState
  export type Props = DatePickerPresetProps
}
