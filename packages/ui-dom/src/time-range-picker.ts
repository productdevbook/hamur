import { timePickerTreeOf } from './date-tree'
import { defineTimePicker, timeRangePickerPartTags as tags } from './time-picker-primitive'

/**
 * TimeRangePicker: a field to type a range of times or choose it in a popup list or columns, as a
 * primitive (01 · The primitive): the shared picker layer of unit `time` (`defineTimePicker`).
 */
export const timeRangePickerPrimitive = /* @__PURE__ */ defineTimePicker('time-range-picker', true)

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const timeRangePickerTags = tags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const timeRangePickerSamples = {
  value: [{ start: '09:00', end: '17:00' }, null],
  defaultValue: [undefined, { start: '22:00', end: '23:30' }],
  name: [undefined, 'times'],
}

/** The parts the server HTML renders, in their nesting. */
export const timeRangePickerTree = /* @__PURE__ */ timePickerTreeOf(
  'TimeRangePicker',
  'Times',
  true,
)
