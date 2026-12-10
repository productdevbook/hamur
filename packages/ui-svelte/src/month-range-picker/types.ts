import type { MonthRange } from '@hamur/ui-core'
import type {
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerUnitChangeEventDetails,
  DatePickerUnitChangeEventReason,
  DatePickerViewChangeEventDetails,
  DatePickerVisibleYearChangeEventDetails,
} from '../date-picker/types'
import type { MonthPickerRootUnitProps } from '../month-picker/types'

export type MonthRangePickerRootOpenChangeEventReason = DatePickerRootOpenChangeEventReason
export type MonthRangePickerRootOpenChangeEventDetails = DatePickerRootOpenChangeEventDetails
export type MonthRangePickerRootChangeEventReason = DatePickerUnitChangeEventReason
export type MonthRangePickerRootChangeEventDetails = DatePickerUnitChangeEventDetails
export type MonthRangePickerRootViewChangeEventDetails = DatePickerViewChangeEventDetails
export type MonthRangePickerRootVisibleYearChangeEventDetails =
  DatePickerVisibleYearChangeEventDetails

export interface MonthRangePickerRootProps extends MonthPickerRootUnitProps {
  /** The range, `null` for none. Use when controlled. */
  value?: MonthRange | null | undefined
  /** The range when initially rendered. Use when uncontrolled. */
  defaultValue?: MonthRange | null | undefined
  /**
   * Event handler called when the range changes: a complete, ordered range, or `null` when a
   * committed range loses an end or stops being ordered. Called for the inputs, the calendar
   * (only on the second press) and a preset (`item-press`). Never called with a partial range.
   */
  onValueChange?:
    | ((value: MonthRange | null, details: DatePickerUnitChangeEventDetails) => void)
    | undefined
}
