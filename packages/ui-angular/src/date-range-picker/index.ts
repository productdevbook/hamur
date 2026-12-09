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
import { DateRangePickerInput } from './DateRangePickerInput'
import {
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerRoot,
  DateRangePickerSeparator,
} from './parts'

export { DateRangePickerInput } from './DateRangePickerInput'
export {
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerRoot,
  DateRangePickerSeparator,
} from './parts'
export type { DateRangePickerClearState } from './parts'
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
export type {
  DatePickerAllLabels as DateRangePickerAllLabels,
  DatePickerIncompleteChangeEvent as DateRangePickerIncompleteChangeEvent,
  DatePickerRootChangeEventDetails as DateRangePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason as DateRangePickerRootChangeEventReason,
  DatePickerValueChangeEvent as DateRangePickerValueChangeEvent,
  DatePickerVisibleMonthChangeEvent as DateRangePickerVisibleMonthChangeEvent,
  DatePickerVisibleMonthChangeEventDetails as DateRangePickerVisibleMonthChangeEventDetails,
} from '../date-picker'

/**
 * Every part of the date range picker, for `imports: [DateRangePicker]`. Segment is DateField's
 * (`hamurDateRangePickerSegment`); Trigger, Portal, Positioner, Popup, Calendar, Preset and Close
 * are DatePicker's.
 */
export const DateRangePicker = [
  DateRangePickerRoot,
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
