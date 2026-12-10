import type { YearRange } from '@hamur/ui-core'
import type {
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerUnitChangeEventDetails,
  DatePickerUnitChangeEventReason,
  DatePickerVisibleYearChangeEventDetails,
} from '../date-picker/types'
import type { YearPickerRootUnitProps } from '../year-picker/types'

export type YearRangePickerRootOpenChangeEventReason = DatePickerRootOpenChangeEventReason
export type YearRangePickerRootOpenChangeEventDetails = DatePickerRootOpenChangeEventDetails
export type YearRangePickerRootChangeEventReason = DatePickerUnitChangeEventReason
export type YearRangePickerRootChangeEventDetails = DatePickerUnitChangeEventDetails
export type YearRangePickerRootVisibleYearChangeEventDetails =
  DatePickerVisibleYearChangeEventDetails

export interface YearRangePickerRootProps extends YearPickerRootUnitProps {
  /** The range, `null` for none. Use when controlled. */
  value?: YearRange | null | undefined
  /** The range when initially rendered. Use when uncontrolled. */
  defaultValue?: YearRange | null | undefined
  /**
   * Event handler called when the range changes: a complete, ordered range, or `null` when a
   * committed range loses an end or stops being ordered. Called for the inputs, the calendar
   * (only on the second press) and a preset (`item-press`). Never called with a partial range.
   */
  onValueChange?:
    | ((value: YearRange | null, details: DatePickerUnitChangeEventDetails) => void)
    | undefined
}
