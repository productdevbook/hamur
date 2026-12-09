import type { DateRange } from '@hamur/ui-core'
import { dateRangePickerPrimitive } from '@hamur/ui-dom/date-range-picker'
import { DateFieldSegment } from '../date-field'
import {
  createPickerRoot,
  DatePickerCalendar,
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

/**
 * Groups all parts of a pair of fields with a calendar popup that picks a range of dates. It
 * renders no element. Values are `{ start, end }` with ISO 8601 strings; `valueChange` is emitted
 * only with a complete, ordered range, or `null`.
 */
export const DateRangePickerRoot = /* @__PURE__ */ createPickerRoot<
  typeof dateRangePickerPrimitive,
  DateRange
>(dateRangePickerPrimitive, 'DateRangePickerRoot', 'date-range')

export {
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerSeparator,
}
export type { DateRangePickerClearState, DateRangePickerSeparatorState } from '../picker-primitive'
export type {
  DatePickerAllLabels as DateRangePickerAllLabels,
  DatePickerPresetState as DateRangePickerPresetState,
  DatePickerRootChangeEventDetails as DateRangePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason as DateRangePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails as DateRangePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason as DateRangePickerRootOpenChangeEventReason,
  DatePickerViewChangeEventDetails as DateRangePickerViewChangeEventDetails,
  DatePickerVisibleMonthChangeEventDetails as DateRangePickerVisibleMonthChangeEventDetails,
} from '../picker-primitive'

export const DateRangePicker = {
  Root: DateRangePickerRoot,
  Control: DateRangePickerControl,
  Input: DateRangePickerInput,
  Segment: DateFieldSegment,
  Separator: DateRangePickerSeparator,
  Clear: DateRangePickerClear,
  Trigger: DatePickerTrigger,
  Portal: DatePickerPortal,
  Positioner: DatePickerPositioner,
  Popup: DatePickerPopup,
  Calendar: DatePickerCalendar,
  Preset: DatePickerPreset,
  Close: DatePickerClose,
}
