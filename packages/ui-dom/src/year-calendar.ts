import { calendarTreeOf } from './date-tree'
import { calendarTags, defineCalendar } from './calendar-primitive'

/**
 * YearCalendar: a grid of years to choose one year or several, as a
 * primitive (01 · The primitive): the shared calendar layer
 * (`defineCalendar`) of unit `year`.
 */
export const yearCalendarPrimitive = /* @__PURE__ */ defineCalendar('year-calendar', 'year', false)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const yearCalendarTags = calendarTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const yearCalendarSamples = {
  value: ['2026', null],
  defaultValue: [undefined, '2019'],
  name: [undefined, 'year'],
  yearsPerPage: [undefined, 8],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const yearCalendarTree = /* @__PURE__ */ calendarTreeOf(
  'YearCalendar',
  'Year',
  'year',
  false,
)
