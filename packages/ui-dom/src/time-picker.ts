import { timePickerTreeOf } from './date-tree'
import { defineTimePicker, timePickerPartTags as tags } from './time-picker-primitive'

/**
 * TimePicker: a field to type a time or choose it in a popup list or columns, as a primitive (01 ·
 * The primitive): the shared picker layer of unit `time` (`defineTimePicker`).
 */
export const timePickerPrimitive = /* @__PURE__ */ defineTimePicker('time-picker', false)

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const timePickerTags = tags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const timePickerSamples = {
  value: ['09:30', null],
  defaultValue: [undefined, '14:00'],
  name: [undefined, 'time'],
}

/** The parts the server HTML renders, in their nesting. */
export const timePickerTree = /* @__PURE__ */ timePickerTreeOf('TimePicker', 'Time', false)
