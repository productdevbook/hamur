import type { TimeString } from '@hamur/ui-core'
import { timePickerPrimitive } from '@hamur/ui-dom/time-picker'
import { DateFieldClear, DateFieldInput, DateFieldSegment } from '../date-field'
import {
  createPickerRoot,
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../picker-primitive'
import {
  timePickerCapability,
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerList,
  TimePickerOption,
} from './parts'

/**
 * Groups all parts of a time field with a popup that picks a time from a List or from Columns. It
 * renders no element. Values are `HH:mm` strings (`HH:mm:ss` with seconds); `valueChange` is
 * emitted only with a complete time, or `null`.
 */
export const TimePickerRoot = /* @__PURE__ */ createPickerRoot<
  typeof timePickerPrimitive,
  TimeString
>(timePickerPrimitive, 'TimePickerRoot', 'time', timePickerCapability)

export {
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerList,
  TimePickerOption,
}
export type {
  TimePickerColumnLabelState,
  TimePickerColumnsState,
  TimePickerColumnState,
  TimePickerListSlot,
  TimePickerListState,
  TimePickerOptionState,
  TimePickerOptionView,
} from './parts'
export type {
  DatePickerPresetState as TimePickerPresetState,
  DatePickerRootChangeEventDetails as TimePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason as TimePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails as TimePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason as TimePickerRootOpenChangeEventReason,
} from '../picker-primitive'
export type {
  DateFieldClearState as TimePickerClearState,
  DateFieldInputState as TimePickerInputState,
  DateFieldRootState as TimePickerControlState,
  DateFieldSegmentState as TimePickerSegmentState,
} from '../date-field'

export const TimePicker = {
  Root: TimePickerRoot,
  Control: DatePickerControl,
  Input: DateFieldInput,
  Segment: DateFieldSegment,
  Clear: DateFieldClear,
  Trigger: DatePickerTrigger,
  Portal: DatePickerPortal,
  Positioner: DatePickerPositioner,
  Popup: DatePickerPopup,
  List: TimePickerList,
  Option: TimePickerOption,
  Columns: TimePickerColumns,
  Column: TimePickerColumn,
  ColumnLabel: TimePickerColumnLabel,
  Preset: DatePickerPreset,
  Close: DatePickerClose,
}
