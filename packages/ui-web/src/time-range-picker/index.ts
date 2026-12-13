import { timeRangePickerPrimitive, timeRangePickerTags } from '@hamur/ui-dom/time-range-picker'
import { timeFieldPrimitive } from '@hamur/ui-dom/time-field'
import { definePicker } from '../internals/picker'
import { timePickerParts } from '../time-picker/parts'

type Element = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A field to type a range of times or choose it in a popup: `<hamur-time-range-picker>` (no element
 * of its own) around its Control (its two Inputs and a Separator) and Trigger, and the Portal,
 * Positioner, Popup with a List or Columns and Presets. Values are `{ start, end }` of times.
 * Form-associated: each Input submits its end under `<name>-start` and `<name>-end`.
 */
export const TimeRangePicker: Record<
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
  | 'List'
  | 'Option'
  | 'Columns'
  | 'Column'
  | 'ColumnLabel'
  | 'Preset'
  | 'Close',
  Element
> = definePicker(timeRangePickerPrimitive, timeRangePickerTags, {
  field: timeFieldPrimitive,
  parts: timePickerParts('time-range-picker'),
}) as never
