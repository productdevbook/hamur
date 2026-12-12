import { timePickerPrimitive, timePickerTags } from '@hamur/ui-dom/time-picker'
import { timeFieldPrimitive } from '@hamur/ui-dom/time-field'
import { definePicker } from '../internals/picker'
import { timePickerParts } from './parts'

type Element = { new (): HTMLElement; prototype: HTMLElement }

/**
 * A field to type a time or choose it in a popup: `<hamur-time-picker>` (no element of its own)
 * around its Control (Input, Clear) and Trigger, and the Portal, Positioner, Popup with a
 * `<hamur-time-picker-list>` of times or `<hamur-time-picker-columns>` of segments, and Presets.
 * Values are `09:30`. The Control is form-associated: it submits the value under the picker's `name`.
 */
export const TimePicker: Record<
  | 'Root'
  | 'Control'
  | 'Input'
  | 'Segment'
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
> = definePicker(timePickerPrimitive, timePickerTags, {
  field: timeFieldPrimitive,
  parts: timePickerParts('time-picker'),
}) as never
