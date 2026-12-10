import { pickerTreeOf } from './date-tree'
import { definePicker, rangePickerTags } from './picker-primitive'

/**
 * MonthRangePicker: a field to type a range of months or choose it in a popup calendar, as a primitive (01 · The
 * primitive): the shared picker layer (`definePicker`) of unit `month`.
 */
export const monthRangePickerPrimitive = /* @__PURE__ */ definePicker(
  'month-range-picker',
  'month',
  true,
)

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const monthRangePickerTags = rangePickerTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const monthRangePickerSamples = {
  value: [{ start: '2026-02', end: '2026-05' }, null],
  defaultValue: [undefined, { start: '2025-11', end: '2026-01' }],
  name: [undefined, 'months'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const monthRangePickerTree = /* @__PURE__ */ pickerTreeOf(
  'MonthRangePicker',
  'Months',
  'month',
  true,
)
