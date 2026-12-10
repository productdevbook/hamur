import { calendarTreeOf } from './date-tree'
import { calendarTags, defineCalendar } from './calendar-primitive'

/**
 * MonthRangeCalendar: a grid of months to choose a range of months, as a
 * primitive (01 · The primitive): the shared calendar layer
 * (`defineCalendar`) of unit `month`, selecting a range.
 */
export const monthRangeCalendarPrimitive = /* @__PURE__ */ defineCalendar(
  'month-range-calendar',
  'month',
  true,
)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const monthRangeCalendarTags = calendarTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const monthRangeCalendarSamples = {
  value: [{ start: '2026-02', end: '2026-05' }, null],
  defaultValue: [undefined, { start: '2025-11', end: '2026-01' }],
  name: [undefined, 'months'],
  visibleYears: [undefined, 2],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const monthRangeCalendarTree = /* @__PURE__ */ calendarTreeOf(
  'MonthRangeCalendar',
  'Period',
  'month',
  true,
)
