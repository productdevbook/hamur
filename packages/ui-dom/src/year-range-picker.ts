import { pickerTreeOf } from './date-tree'
import { definePicker, rangePickerTags } from './picker-primitive'

/**
 * YearRangePicker: a field to type a range of years or choose it in a popup calendar, as a primitive (01 · The
 * primitive): the shared picker layer (`definePicker`) of unit `year`.
 */
export const yearRangePickerPrimitive = /* @__PURE__ */ definePicker(
  'year-range-picker',
  'year',
  true,
)

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const yearRangePickerTags = rangePickerTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const yearRangePickerSamples = {
  value: [{ start: '2021', end: '2024' }, null],
  defaultValue: [undefined, { start: '2030', end: '2033' }],
  name: [undefined, 'years'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const yearRangePickerTree = /* @__PURE__ */ pickerTreeOf(
  'YearRangePicker',
  'Years',
  'year',
  true,
)
