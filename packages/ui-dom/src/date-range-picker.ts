import { pickerTreeOf } from './date-tree'
import { definePicker, rangePickerTags } from './picker-primitive'

/**
 * DateRangePicker: a field to type a range of dates or choose it in a popup calendar, as a primitive (01 · The
 * primitive): the shared picker layer (`definePicker`) of unit `day`.
 */
export const dateRangePickerPrimitive = /* @__PURE__ */ definePicker(
  'date-range-picker',
  'day',
  true,
)

/** The tags of the parts the picker renders itself (`scripts/ui/gen-parts.ts`). */
export const dateRangePickerTags = rangePickerTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const dateRangePickerSamples = {
  value: [{ start: '2026-11-03', end: '2026-11-12' }, null],
  defaultValue: [undefined, { start: '2026-12-30', end: '2027-01-02' }],
  name: [undefined, 'stay'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const dateRangePickerTree = /* @__PURE__ */ pickerTreeOf(
  'DateRangePicker',
  'Stay',
  'day',
  true,
)
