import '../calendar/index'
import { monthRangePickerPrimitive, monthRangePickerTags } from '@hamur/ui-dom/month-range-picker'
import { monthFieldPrimitive } from '@hamur/ui-dom/month-field'
import { monthRangeCalendarPrimitive } from '@hamur/ui-dom/month-range-calendar'
import { definePicker } from '../internals/picker'

type Element = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A field to type a range of months or choose it in a popup calendar: `<hamur-month-range-picker>` (no element of its own)
 * around its Control (its two Inputs and a Separator) and Trigger, and the Portal, Positioner, Popup
 * with the `<hamur-month-range-picker-calendar>` and Presets. Values are `{ start, end }` of months.
 * Form-associated: the Root submits nothing itself, each Input submits its end under `<name>-start` and `<name>-end`.
 */
export const MonthRangePicker: Record<
  | 'Root'
  | 'Control'
  | 'Input'
  | 'Segment'
  | 'Separator'
  | 'Clear'
  | 'Trigger'
  | 'Portal'
  | 'Positioner'
  | 'Popup'
  | 'Calendar'
  | 'Preset'
  | 'Close',
  Element
> = definePicker(monthRangePickerPrimitive, monthRangePickerTags, {
  field: monthFieldPrimitive,
  calendar: monthRangeCalendarPrimitive,
}) as never
