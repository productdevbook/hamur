import type { YearRange } from '@hamur/ui-core'
import { yearRangePickerPrimitive } from '@hamur/ui-dom/year-range-picker'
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

export const YearRangePickerRoot = /* @__PURE__ */ createPickerRoot<
  typeof yearRangePickerPrimitive,
  YearRange
>(yearRangePickerPrimitive, 'YearRangePickerRoot', 'year-range')

export type {
  DatePickerAllLabels as YearRangePickerAllLabels,
  DatePickerPresetState as YearRangePickerPresetState,
  DatePickerRootOpenChangeEventDetails as YearRangePickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason as YearRangePickerRootOpenChangeEventReason,
  DatePickerUnitChangeEventDetails as YearRangePickerRootChangeEventDetails,
  DatePickerUnitChangeEventReason as YearRangePickerRootChangeEventReason,
  DatePickerVisibleYearChangeEventDetails as YearRangePickerRootVisibleYearChangeEventDetails,
} from '../picker-primitive'

export const YearRangePicker = {
  Root: YearRangePickerRoot,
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
