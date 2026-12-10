import type { MonthString } from '@hamur/ui-core'
import { monthPickerPrimitive } from '@hamur/ui-dom/month-picker'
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

export const MonthPickerRoot = /* @__PURE__ */ createPickerRoot<
  typeof monthPickerPrimitive,
  MonthString
>(monthPickerPrimitive, 'MonthPickerRoot', 'month')

export type {
  DatePickerAllLabels as MonthPickerAllLabels,
  DatePickerPresetState as MonthPickerPresetState,
  DatePickerRootOpenChangeEventDetails as MonthPickerRootOpenChangeEventDetails,
  DatePickerRootOpenChangeEventReason as MonthPickerRootOpenChangeEventReason,
  DatePickerUnitChangeEventDetails as MonthPickerRootChangeEventDetails,
  DatePickerUnitChangeEventReason as MonthPickerRootChangeEventReason,
  DatePickerViewChangeEventDetails as MonthPickerRootViewChangeEventDetails,
  DatePickerVisibleYearChangeEventDetails as MonthPickerRootVisibleYearChangeEventDetails,
} from '../picker-primitive'

export const MonthPicker = {
  Root: MonthPickerRoot,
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
