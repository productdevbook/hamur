import '../calendar/index'
import { datePickerPrimitive, datePickerTags } from '@hamur/ui-dom/date-picker'
import { dateFieldPrimitive } from '@hamur/ui-dom/date-field'
import { calendarPrimitive } from '@hamur/ui-dom/calendar-primitive'
import { definePicker } from '../internals/picker'

type Element = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A field to type a date or choose it in a popup calendar: `<hamur-date-picker>` (no element of its own)
 * around its Control (Input, Clear) and Trigger, and the Portal, Positioner, Popup
 * with the `<hamur-date-picker-calendar>` and Presets. Values are `2026-11-07`.
 * The Control is form-associated: it submits the value under the picker's `name`.
 */
export const DatePicker: Record<
  | 'Root'
  | 'Control'
  | 'Input'
  | 'Segment'
  | 'Clear'
  | 'Trigger'
  | 'Portal'
  | 'Positioner'
  | 'Popup'
  | 'Calendar'
  | 'Preset'
  | 'Close',
  Element
> = definePicker(datePickerPrimitive, datePickerTags, {
  field: dateFieldPrimitive,
  calendar: calendarPrimitive,
}) as never
