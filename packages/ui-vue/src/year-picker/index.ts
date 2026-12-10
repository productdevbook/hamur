import type { YearString } from '@hamur/ui-core'
import { yearPickerPrimitive } from '@hamur/ui-dom/year-picker'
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

export const YearPickerRoot = /* @__PURE__ */ createPickerRoot<
  typeof yearPickerPrimitive,
  YearString
>(yearPickerPrimitive, 'YearPickerRoot', 'year')

export type {
  DatePickerAllLabels as YearPickerAllLabels,
  DatePickerPresetState as YearPickerPresetState,
  DatePickerRootOpenChangeEventDetails as YearPickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason as YearPickerRootOpenChangeEventReason,
  DatePickerUnitChangeEventDetails as YearPickerRootChangeEventDetails,
  DatePickerUnitChangeEventReason as YearPickerRootChangeEventReason,
  DatePickerVisibleYearChangeEventDetails as YearPickerRootVisibleYearChangeEventDetails,
} from '../picker-primitive'

export const YearPicker = {
  Root: YearPickerRoot,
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
