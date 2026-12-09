'use client'
import * as React from 'react'
import type { MonthRange } from '@hamur/ui-core'
import { monthRangePickerPrimitive } from '@hamur/ui-dom/month-range-picker'
import { createPickerRoot } from '../../internals/picker/picker'
import type {
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerUnitChangeEventDetails,
  DatePickerUnitChangeEventReason,
  DatePickerViewChangeEventDetails,
  DatePickerVisibleYearChangeEventDetails,
} from '../../date-picker/root/DatePickerRootTypes'
import type { MonthPickerRootUnitProps } from '../../month-picker/root/MonthPickerRoot'

const Root = createPickerRoot(monthRangePickerPrimitive) as React.FC<object>

/**
 * Groups all parts of a pair of month fields with a calendar popup that picks a range of months.
 * It renders no element. Values are `{ start, end }` with month strings; `onValueChange` is called
 * only with a complete, ordered range, or `null`.
 *
 * Documentation: [Base UI Month Range Picker](https://base-ui.com/react/components/month-range-picker)
 */
export function MonthRangePickerRoot(
  componentProps: MonthRangePickerRoot.Props,
): React.JSX.Element {
  return <Root {...componentProps} />
}

export interface MonthRangePickerRootProps extends MonthPickerRootUnitProps {
  /**
   * The range, `null` for none. Use when controlled.
   */
  value?: MonthRange | null | undefined
  /**
   * The range when initially rendered. Use when uncontrolled.
   */
  defaultValue?: MonthRange | null | undefined
  /**
   * Event handler called when the range changes: a complete, ordered range, or `null` when a
   * committed range loses an end or stops being ordered. Called for the inputs, the calendar (only
   * on the second press) and a preset (`item-press`). Never called with a partial range.
   */
  onValueChange?:
    | ((value: MonthRange | null, eventDetails: DatePickerUnitChangeEventDetails) => void)
    | undefined
}

export namespace MonthRangePickerRoot {
  export type Props = MonthRangePickerRootProps
  export type ChangeEventReason = DatePickerUnitChangeEventReason
  export type ChangeEventDetails = DatePickerUnitChangeEventDetails
  export type OpenChangeEventReason = DatePickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = DatePickerRootOpenChangeEventDetails
  export type ViewChangeEventDetails = DatePickerViewChangeEventDetails
  export type VisibleYearChangeEventDetails = DatePickerVisibleYearChangeEventDetails
}
