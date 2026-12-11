import '../calendar/index'
import { yearRangePickerPrimitive, yearRangePickerTags } from '@hamur/ui-dom/year-range-picker'
import { yearFieldPrimitive } from '@hamur/ui-dom/year-field'
import { yearRangeCalendarPrimitive } from '@hamur/ui-dom/year-range-calendar'
import { definePicker } from '../internals/picker'

type Element = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A field to type a range of years or choose it in a popup calendar: `<hamur-year-range-picker>` (no element of its own)
 * around its Control (its two Inputs and a Separator) and Trigger, and the Portal, Positioner, Popup
 * with the `<hamur-year-range-picker-calendar>` and Presets. Values are `{ start, end }` of years.
 * Form-associated: the Root submits nothing itself, each Input submits its end under `<name>-start` and `<name>-end`.
 */
export const YearRangePicker: Record<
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
> = definePicker(yearRangePickerPrimitive, yearRangePickerTags, {
  field: yearFieldPrimitive,
  calendar: yearRangeCalendarPrimitive,
}) as never
