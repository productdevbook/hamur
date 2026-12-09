import type { DateString } from '@hamur/ui-core'
import { datePickerPrimitive } from '@hamur/ui-dom/date-picker'
import { DateFieldClear, DateFieldInput, DateFieldSegment } from '../date-field'
import {
  createPickerRoot,
  DatePickerCalendar,
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../picker-primitive'

/**
 * Groups all parts of a field with a calendar popup that picks one date. It renders no element.
 * Values are ISO 8601 strings such as `'2026-11-07'`; `valueChange` is emitted only with a
 * complete, real date, or `null`.
 */
export const DatePickerRoot = /* @__PURE__ */ createPickerRoot<
  typeof datePickerPrimitive,
  DateString
>(datePickerPrimitive, 'DatePickerRoot', 'date')

export {
  DatePickerCalendar,
  DatePickerClose,
  DatePickerControl,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
}
export type {
  DatePickerAllLabels,
  DatePickerPresetState,
  DatePickerRootChangeEventDetails,
  DatePickerRootChangeEventReason,
  DatePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason,
  DatePickerViewChangeEventDetails,
  DatePickerVisibleMonthChangeEventDetails,
} from '../picker-primitive'
export type {
  DateFieldClearState as DatePickerClearState,
  DateFieldInputState as DatePickerInputState,
  DateFieldRootState as DatePickerControlState,
  DateFieldSegmentState as DatePickerSegmentState,
} from '../date-field'

export const DatePicker = {
  Root: DatePickerRoot,
  Control: DatePickerControl,
  Input: DateFieldInput,
  Segment: DateFieldSegment,
  Clear: DateFieldClear,
  Trigger: DatePickerTrigger,
  Portal: DatePickerPortal,
  Positioner: DatePickerPositioner,
  Popup: DatePickerPopup,
  Calendar: DatePickerCalendar,
  Preset: DatePickerPreset,
  Close: DatePickerClose,
}
