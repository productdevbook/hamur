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
import { YearPickerRoot } from './parts'

export { YearPickerRoot } from './parts'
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
  DatePickerAllLabels as YearPickerAllLabels,
  DatePickerIncompleteChangeEvent as YearPickerIncompleteChangeEvent,
  DatePickerPresetState as YearPickerPresetState,
  DatePickerUnitChangeEventDetails as YearPickerRootChangeEventDetails,
  DatePickerUnitChangeEventReason as YearPickerRootChangeEventReason,
  DatePickerValueChangeEvent as YearPickerValueChangeEvent,
  DatePickerVisibleYearChangeEvent as YearPickerVisibleYearChangeEvent,
  DatePickerVisibleYearChangeEventDetails as YearPickerVisibleYearChangeEventDetails,
} from '../date-picker'

/**
 * Every part of the year picker, for `imports: [YearPicker]`. The parts are DatePicker's and
 * DateField's.
 */
export const YearPicker = [
  YearPickerRoot,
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
