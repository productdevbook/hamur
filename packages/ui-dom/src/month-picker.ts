import { pickerTreeOf } from './date-tree'
import { definePicker, pickerTags } from './picker-primitive'

/**
 * MonthPicker: a field to type a month or choose it in a popup calendar, as a primitive (01 · The
 * primitive): the shared picker layer (`definePicker`) of unit `month`.
 */
export const monthPickerPrimitive = /* @__PURE__ */ definePicker('month-picker', 'month', false)

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const monthPickerTags = pickerTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const monthPickerSamples = {
  value: ['2026-11', null],
  defaultValue: [undefined, '2025-03'],
  name: [undefined, 'month'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const monthPickerTree = /* @__PURE__ */ pickerTreeOf('MonthPicker', 'Month', 'month', false)
