import { calendarTreeOf } from './date-tree'
import { calendarTags, defineCalendar } from './calendar-primitive'

/**
 * YearRangeCalendar: a grid of years to choose a range of years, as a
 * primitive (01 · The primitive): the shared calendar layer
 * (`defineCalendar`) of unit `year`, selecting a range.
 */
export const yearRangeCalendarPrimitive = /* @__PURE__ */ defineCalendar(
  'year-range-calendar',
  'year',
  true,
)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const yearRangeCalendarTags = calendarTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const yearRangeCalendarSamples = {
  value: [{ start: '2021', end: '2024' }, null],
  defaultValue: [undefined, { start: '2030', end: '2033' }],
  name: [undefined, 'years'],
  yearsPerPage: [undefined, 8],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const yearRangeCalendarTree = /* @__PURE__ */ calendarTreeOf(
  'YearRangeCalendar',
  'Years',
  'year',
  true,
)
