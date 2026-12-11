import '../calendar/index'
import { yearPickerPrimitive, yearPickerTags } from '@hamur/ui-dom/year-picker'
import { yearFieldPrimitive } from '@hamur/ui-dom/year-field'
import { yearCalendarPrimitive } from '@hamur/ui-dom/year-calendar'
import { definePicker } from '../internals/picker'

type Element = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A field to type a year or choose it in a popup calendar: `<hamur-year-picker>` (no element of its own)
 * around its Control (Input, Clear) and Trigger, and the Portal, Positioner, Popup
 * with the `<hamur-year-picker-calendar>` and Presets. Values are `2026`.
 * The Control is form-associated: it submits the value under the picker's `name`.
 */
export const YearPicker: Record<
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
> = definePicker(yearPickerPrimitive, yearPickerTags, {
  field: yearFieldPrimitive,
  calendar: yearCalendarPrimitive,
}) as never
