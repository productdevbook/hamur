import {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
import { DatePickerPreset, DatePickerRoot } from './parts'
import {
  DatePickerCalendar,
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerTrigger,
} from './DatePickerParts'

export * from './types'
export {
  DatePickerCalendar,
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerTrigger,
} from './DatePickerParts'
export { DatePickerPreset, DatePickerRoot } from './parts'
export type { DatePickerPresetState } from './parts'
// The DateField parts, so an ahead-of-time compiler finds each directive of the array here.
export {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'

/**
 * Every part of the date picker, for `imports: [DatePicker]`. Input, Segment and Clear are
 * DateField's (`hamurDatePickerInput`, `hamurDatePickerSegment`, `hamurDatePickerClear`).
 */
export const DatePicker = [
  DatePickerRoot,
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
