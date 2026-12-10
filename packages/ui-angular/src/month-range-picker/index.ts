import { DateFieldInput, DateFieldInputContent, DateFieldSegment } from '../date-field'
import {
  DatePickerCalendar,
  DatePickerClose,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../date-picker'
import {
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerSeparator,
} from '../date-range-picker'
import { MonthRangePickerRoot } from './parts'

export { MonthRangePickerRoot } from './parts'
// The shared parts, so an ahead-of-time compiler finds each directive of the array here.
export { DateFieldInput, DateFieldInputContent, DateFieldSegment } from '../date-field'
export {
  DatePickerCalendar,
  DatePickerClose,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../date-picker'
export {
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerSeparator,
} from '../date-range-picker'
export type {
  DatePickerAllLabels as MonthRangePickerAllLabels,
  DatePickerIncompleteChangeEvent as MonthRangePickerIncompleteChangeEvent,
  DatePickerUnitChangeEventDetails as MonthRangePickerRootChangeEventDetails,
  DatePickerUnitChangeEventReason as MonthRangePickerRootChangeEventReason,
  DatePickerValueChangeEvent as MonthRangePickerValueChangeEvent,
  DatePickerViewChangeEvent as MonthRangePickerViewChangeEvent,
  DatePickerViewChangeEventDetails as MonthRangePickerViewChangeEventDetails,
  DatePickerVisibleYearChangeEvent as MonthRangePickerVisibleYearChangeEvent,
  DatePickerVisibleYearChangeEventDetails as MonthRangePickerVisibleYearChangeEventDetails,
} from '../date-picker'

/**
 * Every part of the month range picker, for `imports: [MonthRangePicker]`. The parts are
 * DateRangePicker's, DatePicker's and DateField's.
 */
export const MonthRangePicker = [
  MonthRangePickerRoot,
  DateRangePickerControl,
  DateRangePickerInput,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateRangePickerSeparator,
  DateRangePickerClear,
  DatePickerTrigger,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPopup,
  DatePickerCalendar,
  DatePickerPreset,
  DatePickerClose,
] as const
