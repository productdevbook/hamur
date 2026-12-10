import { calendarTreeOf } from './date-tree'
import { calendarTags, defineCalendar } from './calendar-primitive'

/**
 * RangeCalendar: a grid of days to choose a range of dates, as a
 * primitive (01 · The primitive): the shared calendar layer
 * (`defineCalendar`) of unit `day`, selecting a range.
 */
export const rangeCalendarPrimitive = /* @__PURE__ */ defineCalendar('range-calendar', 'day', true)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const rangeCalendarTags = calendarTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const rangeCalendarSamples = {
  value: [{ start: '2026-11-03', end: '2026-11-12' }, null],
  defaultValue: [undefined, { start: '2026-12-30', end: '2027-01-02' }],
  name: [undefined, 'stay'],
  visibleMonths: [undefined, 2],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const rangeCalendarTree = /* @__PURE__ */ calendarTreeOf(
  'RangeCalendar',
  'Stay',
  'day',
  true,
)
