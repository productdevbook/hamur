import type { TimeRange } from '@hamur/ui-core'
import { timeRangePickerPrimitive } from '@hamur/ui-dom/time-range-picker'
import { DateFieldSegment } from '../date-field'
import {
  createPickerRoot,
  DatePickerClose,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerSeparator,
} from '../picker-primitive'
import {
  timePickerCapability,
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerList,
  TimePickerOption,
} from '../time-picker/parts'

/**
 * Groups all parts of a pair of time fields with a popup that picks a start and an end time. It
 * renders no element. Values are `{ start, end }` with `HH:mm` strings; `valueChange` is emitted
 * only with a complete range, or `null`.
 */
export const TimeRangePickerRoot = /* @__PURE__ */ createPickerRoot<
  typeof timeRangePickerPrimitive,
  TimeRange
>(timeRangePickerPrimitive, 'TimeRangePickerRoot', 'time-range', timePickerCapability)

export type {
  TimePickerColumnLabelState as TimeRangePickerColumnLabelState,
  TimePickerColumnsState as TimeRangePickerColumnsState,
  TimePickerColumnState as TimeRangePickerColumnState,
  TimePickerListSlot as TimeRangePickerListSlot,
  TimePickerListState as TimeRangePickerListState,
  TimePickerOptionState as TimeRangePickerOptionState,
} from '../time-picker/parts'
export type {
  DatePickerPresetState as TimeRangePickerPresetState,
  DatePickerRootChangeEventDetails as TimeRangePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason as TimeRangePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails as TimeRangePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason as TimeRangePickerRootOpenChangeEventReason,
  DateRangePickerClearState as TimeRangePickerClearState,
  DateRangePickerSeparatorState as TimeRangePickerSeparatorState,
} from '../picker-primitive'

export const TimeRangePicker = {
  Root: TimeRangePickerRoot,
  Control: DateRangePickerControl,
  Input: DateRangePickerInput,
  Segment: DateFieldSegment,
  Separator: DateRangePickerSeparator,
  Clear: DateRangePickerClear,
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
