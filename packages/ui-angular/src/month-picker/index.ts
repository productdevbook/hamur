import {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
import {
  DatePickerCalendar,
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../date-picker'
import { MonthPickerRoot } from './parts'

export { MonthPickerRoot } from './parts'
// The shared parts, so an ahead-of-time compiler finds each directive of the array here.
export {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
export {
  DatePickerCalendar,
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../date-picker'
export type {
  DatePickerAllLabels as MonthPickerAllLabels,
  DatePickerIncompleteChangeEvent as MonthPickerIncompleteChangeEvent,
  DatePickerPresetState as MonthPickerPresetState,
  DatePickerUnitChangeEventDetails as MonthPickerRootChangeEventDetails,
  DatePickerUnitChangeEventReason as MonthPickerRootChangeEventReason,
  DatePickerValueChangeEvent as MonthPickerValueChangeEvent,
  DatePickerViewChangeEvent as MonthPickerViewChangeEvent,
  DatePickerViewChangeEventDetails as MonthPickerViewChangeEventDetails,
  DatePickerVisibleYearChangeEvent as MonthPickerVisibleYearChangeEvent,
  DatePickerVisibleYearChangeEventDetails as MonthPickerVisibleYearChangeEventDetails,
} from '../date-picker'

/**
 * Every part of the month picker, for `imports: [MonthPicker]`. The parts are DatePicker's and
 * DateField's.
 */
export const MonthPicker = [
  MonthPickerRoot,
  DatePickerControl,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
  DatePickerTrigger,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPopup,
  DatePickerCalendar,
  DatePickerPreset,
  DatePickerClose,
] as const
