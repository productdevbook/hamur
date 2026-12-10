import { calendarTreeOf } from './date-tree'
import { calendarTags, defineCalendar } from './calendar-primitive'

/**
 * MonthCalendar: a grid of months to choose one month or several, as a
 * primitive (01 · The primitive): the shared calendar layer
 * (`defineCalendar`) of unit `month`.
 */
export const monthCalendarPrimitive = /* @__PURE__ */ defineCalendar(
  'month-calendar',
  'month',
  false,
)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const monthCalendarTags = calendarTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const monthCalendarSamples = {
  value: ['2026-11', null],
  defaultValue: [undefined, '2025-03'],
  name: [undefined, 'month'],
  defaultView: [undefined, 'year'],
}

/** The parts the server HTML renders, in their nesting (BN-626). */
export const monthCalendarTree = /* @__PURE__ */ calendarTreeOf(
  'MonthCalendar',
  'Period',
  'month',
  false,
)
