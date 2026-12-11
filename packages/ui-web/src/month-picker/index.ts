import '../calendar/index'
import { monthPickerPrimitive, monthPickerTags } from '@hamur/ui-dom/month-picker'
import { monthFieldPrimitive } from '@hamur/ui-dom/month-field'
import { monthCalendarPrimitive } from '@hamur/ui-dom/month-calendar'
import { definePicker } from '../internals/picker'

type Element = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A field to type a month or choose it in a popup calendar: `<hamur-month-picker>` (no element of its own)
 * around its Control (Input, Clear) and Trigger, and the Portal, Positioner, Popup
 * with the `<hamur-month-picker-calendar>` and Presets. Values are `2026-11`.
 * The Control is form-associated: it submits the value under the picker's `name`.
 */
export const MonthPicker: Record<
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
> = definePicker(monthPickerPrimitive, monthPickerTags, {
  field: monthFieldPrimitive,
  calendar: monthCalendarPrimitive,
}) as never
