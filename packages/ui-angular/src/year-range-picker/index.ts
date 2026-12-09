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
import { YearRangePickerRoot } from './parts'

export { YearRangePickerRoot } from './parts'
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
  DatePickerAllLabels as YearRangePickerAllLabels,
  DatePickerIncompleteChangeEvent as YearRangePickerIncompleteChangeEvent,
  DatePickerUnitChangeEventDetails as YearRangePickerRootChangeEventDetails,
  DatePickerUnitChangeEventReason as YearRangePickerRootChangeEventReason,
  DatePickerValueChangeEvent as YearRangePickerValueChangeEvent,
  DatePickerVisibleYearChangeEvent as YearRangePickerVisibleYearChangeEvent,
  DatePickerVisibleYearChangeEventDetails as YearRangePickerVisibleYearChangeEventDetails,
} from '../date-picker'

/**
 * Every part of the year range picker, for `imports: [YearRangePicker]`. The parts are
 * DateRangePicker's, DatePicker's and DateField's.
 */
export const YearRangePicker = [
  YearRangePickerRoot,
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
