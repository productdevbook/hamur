import { pickerTreeOf } from './date-tree'
import { definePicker, pickerTags } from './picker-primitive'

/**
 * DatePicker: a field to type a date or choose it in a popup calendar, as a primitive (01 · The
 * primitive): the shared picker layer (`definePicker`) of unit `day`.
 */
export const datePickerPrimitive = /* @__PURE__ */ definePicker('date-picker', 'day', false)

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const datePickerTags = pickerTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const datePickerSamples = {
  value: ['2026-11-07', null],
  defaultValue: [undefined, '2026-12-25'],
  name: [undefined, 'date'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const datePickerTree = /* @__PURE__ */ pickerTreeOf('DatePicker', 'Date', 'day', false)
