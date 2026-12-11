import '../calendar/index'
import { dateRangePickerPrimitive, dateRangePickerTags } from '@hamur/ui-dom/date-range-picker'
import { dateFieldPrimitive } from '@hamur/ui-dom/date-field'
import { rangeCalendarPrimitive } from '@hamur/ui-dom/range-calendar'
import { definePicker } from '../internals/picker'

type Element = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A field to type a range of dates or choose it in a popup calendar: `<hamur-date-range-picker>` (no element of its own)
 * around its Control (its two Inputs and a Separator) and Trigger, and the Portal, Positioner, Popup
 * with the `<hamur-date-range-picker-calendar>` and Presets. Values are `{ start, end }` of ISO 8601 dates.
 * Form-associated: the Root submits nothing itself, each Input submits its end under `<name>-start` and `<name>-end`.
 */
export const DateRangePicker: Record<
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
> = definePicker(dateRangePickerPrimitive, dateRangePickerTags, {
  field: dateFieldPrimitive,
  calendar: rangeCalendarPrimitive,
}) as never
