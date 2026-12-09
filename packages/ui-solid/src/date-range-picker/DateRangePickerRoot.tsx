import type { DateRange } from '@hamur/ui-core'
import { dateRangePickerPrimitive } from '@hamur/ui-dom/date-range-picker'
import { createPickerRoot } from '../internals/picker'
import type {
  DatePickerRootBaseProps,
  DatePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerRootViewProps,
  DatePickerViewChangeEventDetails,
  DatePickerVisibleMonthChangeEventDetails,
} from '../date-picker/DatePickerRootTypes'

export type DateRangePickerRootChangeEventReason = DatePickerRootChangeEventReason
export type DateRangePickerRootChangeEventDetails = DatePickerRootChangeEventDetails
export type DateRangePickerRootOpenChangeEventReason = DatePickerRootOpenChangeEventReason
export type DateRangePickerRootOpenChangeEventDetails = DatePickerRootOpenChangeEventDetails
export type DateRangePickerVisibleMonthChangeEventDetails = DatePickerVisibleMonthChangeEventDetails

const Root = createPickerRoot(dateRangePickerPrimitive)

export interface DateRangePickerRootProps extends DatePickerRootBaseProps, DatePickerRootViewProps {
  /** The range, `null` for none. Use when controlled. */
  value?: DateRange | null | undefined
  /** The range when initially rendered. Use when uncontrolled. */
  defaultValue?: DateRange | null | undefined
  /**
   * Event handler called when the range changes: a complete, ordered range, or `null` when a
   * committed range loses an end or stops being ordered. Called for the inputs (`type`, `step`,
   * `paste`, `clear`, `blur`), the calendar (`pointer`, `keyboard`; only on the second press) and
   * a preset (`item-press`). Never called with a partial range.
   */
  onValueChange?:
    | ((value: DateRange | null, eventDetails: DatePickerRootChangeEventDetails) => void)
    | undefined
}

/**
 * Groups all parts of a pair of fields with a calendar popup that picks a range of dates. It
 * renders no element. Values are `{ start, end }` with ISO 8601 strings; `onValueChange` is called
 * only with a complete, ordered range, or `null`.
 *
 * Documentation: [Base UI Date Range Picker](https://base-ui.com/react/components/date-range-picker)
 */
export function DateRangePickerRoot(props: DateRangePickerRootProps) {
  return Root(props as Record<string, unknown>)
}

export namespace DateRangePickerRoot {
  export type Props = DateRangePickerRootProps
  export type ChangeEventReason = DateRangePickerRootChangeEventReason
  export type ChangeEventDetails = DateRangePickerRootChangeEventDetails
  export type OpenChangeEventReason = DateRangePickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = DateRangePickerRootOpenChangeEventDetails
  export type VisibleMonthChangeEventDetails = DateRangePickerVisibleMonthChangeEventDetails
  export type ViewChangeEventDetails = DatePickerViewChangeEventDetails
}
