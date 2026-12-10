import { pickerTreeOf } from './date-tree'
import { definePicker, pickerTags } from './picker-primitive'

/**
 * YearPicker: a field to type a year or choose it in a popup calendar, as a primitive (01 · The
 * primitive): the shared picker layer (`definePicker`) of unit `year`.
 */
export const yearPickerPrimitive = /* @__PURE__ */ definePicker('year-picker', 'year', false)

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const yearPickerTags = pickerTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const yearPickerSamples = {
  value: ['2026', null],
  defaultValue: [undefined, '2019'],
  name: [undefined, 'year'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const yearPickerTree = /* @__PURE__ */ pickerTreeOf('YearPicker', 'Year', 'year', false)
