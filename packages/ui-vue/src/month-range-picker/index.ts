import type { MonthRange } from '@hamur/ui-core'
import { monthRangePickerPrimitive } from '@hamur/ui-dom/month-range-picker'
import { DateFieldSegment } from '../date-field'
import {
  createPickerRoot,
  DatePickerCalendar,
  DatePickerClose,
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerSeparator,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../picker-primitive'

export const MonthRangePickerRoot = /* @__PURE__ */ createPickerRoot<
  typeof monthRangePickerPrimitive,
  MonthRange
>(monthRangePickerPrimitive, 'MonthRangePickerRoot', 'month-range')

export type {
  DatePickerAllLabels as MonthRangePickerAllLabels,
  DatePickerPresetState as MonthRangePickerPresetState,
  DatePickerRootOpenChangeEventDetails as MonthRangePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason as MonthRangePickerRootOpenChangeEventReason,
  DatePickerUnitChangeEventDetails as MonthRangePickerRootChangeEventDetails,
  DatePickerUnitChangeEventReason as MonthRangePickerRootChangeEventReason,
  DatePickerViewChangeEventDetails as MonthRangePickerRootViewChangeEventDetails,
  DatePickerVisibleYearChangeEventDetails as MonthRangePickerRootVisibleYearChangeEventDetails,
} from '../picker-primitive'

export const MonthRangePicker = {
  Root: MonthRangePickerRoot,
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
