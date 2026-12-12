import { DateFieldInput, DateFieldInputContent, DateFieldSegment } from '../date-field'
import {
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
import {
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerList,
  TimePickerOption,
  TimePickerOptions,
} from '../time-picker'
import { TimeRangePickerRoot } from './parts'

export { TimeRangePickerRoot } from './parts'
// The shared parts, so an ahead-of-time compiler finds each directive of the array here.
export { DateFieldInput, DateFieldInputContent, DateFieldSegment } from '../date-field'
export {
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
export {
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerList,
  TimePickerOption,
  TimePickerOptions,
} from '../time-picker'

/**
 * Every part of the time range picker, for `imports: [TimeRangePicker]`. The parts are
 * TimePicker's, DateRangePicker's, DatePicker's and DateField's.
 */
export const TimeRangePicker = [
  TimeRangePickerRoot,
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
  TimePickerList,
  TimePickerOptions,
  TimePickerOption,
  TimePickerColumns,
  TimePickerColumn,
  TimePickerColumnLabel,
  DatePickerPreset,
  DatePickerClose,
] as const
