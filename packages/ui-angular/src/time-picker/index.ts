import {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
import {
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../date-picker'
import {
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerList,
  TimePickerOption,
  TimePickerRoot,
} from './parts'
import { TimePickerOptions } from './TimePickerOptions'

export * from './types'
export {
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerList,
  TimePickerOption,
  TimePickerRoot,
} from './parts'
export type {
  TimePickerColumnLabelState,
  TimePickerColumnState,
  TimePickerColumnsState,
  TimePickerListState,
  TimePickerOptionState,
} from './parts'
export { TimePickerOptions } from './TimePickerOptions'
// The shared parts, so an ahead-of-time compiler finds each directive of the array here.
export {
  DateFieldClear,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
} from '../date-field'
export {
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../date-picker'

/**
 * Every part of the time picker, for `imports: [TimePicker]`. Control, Trigger, Portal,
 * Positioner, Popup, Preset and Close are DatePicker's; Input, Segment and Clear are DateField's.
 */
export const TimePicker = [
  TimePickerRoot,
  DatePickerControl,
  DateFieldInput,
  DateFieldInputContent,
  DateFieldSegment,
  DateFieldClear,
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
