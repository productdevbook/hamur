import type { REASONS } from '@hamur/ui-core'
import type {
  CalendarLabels,
  CalendarPageBehavior,
  CalendarView,
  ChangeEventDetails,
  DateFieldLabels,
  DatePickerLabels,
  DateString,
  FieldChangeReason,
  FieldParts,
  MonthString,
  YearString,
} from '@hamur/ui-core'

export type DatePickerRootChangeEventReason =
  | FieldChangeReason
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.itemPress

export type DatePickerRootChangeEventDetails = ChangeEventDetails<DatePickerRootChangeEventReason>

/** The reasons of a month or year picker: DatePicker's, and `'none'` for the form's reset. */
export type DatePickerUnitChangeEventReason = DatePickerRootChangeEventReason | typeof REASONS.none

export type DatePickerUnitChangeEventDetails = ChangeEventDetails<DatePickerUnitChangeEventReason>

export type DatePickerVisibleMonthChangeEventDetails = ChangeEventDetails<
  typeof REASONS.pointer | typeof REASONS.keyboard | typeof REASONS.none
>

export type DatePickerVisibleYearChangeEventDetails = DatePickerVisibleMonthChangeEventDetails

export type DatePickerViewChangeEventDetails = DatePickerVisibleMonthChangeEventDetails

/** `valueChange`: a complete date (a complete, ordered range), or `null`. */
export interface DatePickerValueChangeEvent<Value = DateString> {
  value: Value | null
  details: DatePickerRootChangeEventDetails
}

/** `visibleMonthChange`: the first visible month. */
export interface DatePickerVisibleMonthChangeEvent {
  value: MonthString
  details: DatePickerVisibleMonthChangeEventDetails
}

/** `visibleYearChange`: the first visible year, or the first year of a year picker's page. */
export interface DatePickerVisibleYearChangeEvent {
  value: YearString
  details: DatePickerVisibleYearChangeEventDetails
}

/** `viewChange`: the view the calendar shows. */
export interface DatePickerViewChangeEvent<View extends CalendarView = CalendarView> {
  value: View
  details: DatePickerViewChangeEventDetails
}

/** `incompleteChange`: the numbers of every segment (`null` for an empty one) as `value`. */
export interface DatePickerIncompleteChangeEvent {
  value: FieldParts
  details: ChangeEventDetails<FieldChangeReason>
}

/** The labels of the picker, the field and the calendar, merged. */
export type DatePickerAllLabels = Partial<DatePickerLabels & DateFieldLabels & CalendarLabels>

/** The options a picker hands its calendar beyond the value, the bounds and today. */
export interface DatePickerCalendarSettings {
  firstDayOfWeek?: number | undefined
  visibleMonths?: number | undefined
  fixedWeeks?: boolean | undefined
  pageBehavior?: CalendarPageBehavior | undefined
  visibleYears?: number | undefined
  views?: readonly CalendarView[] | undefined
  columns?: number | undefined
  yearsPerPage?: number | undefined
}
