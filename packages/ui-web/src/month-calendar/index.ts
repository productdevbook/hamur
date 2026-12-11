import { monthCalendarPrimitive, monthCalendarTags } from '@hamur/ui-dom/month-calendar'
import { defineCalendarParts, singleValueRoot } from '../internals/calendar'
import type { Elements } from '../internals/primitive'

type Parts = Elements<typeof monthCalendarPrimitive, typeof monthCalendarTags>

const parts: Parts = defineCalendarParts(monthCalendarPrimitive, monthCalendarTags, singleValueRoot)

/**
 * A grid of months to choose one month, or several with `multiple`. Values are `2026-11`.
 * Form-associated: the form gets its value under its `name`.
 */
export const MonthCalendar: Pick<
  Parts,
  | 'Root'
  | 'PrevButton'
  | 'NextButton'
  | 'Heading'
  | 'ViewTrigger'
  | 'MonthGrid'
  | 'YearGrid'
  | 'GridBody'
  | 'GridRow'
  | 'Cell'
  | 'Month'
  | 'Year'
> = {
  Root: parts.Root,
  PrevButton: parts.PrevButton,
  NextButton: parts.NextButton,
  Heading: parts.Heading,
  ViewTrigger: parts.ViewTrigger,
  MonthGrid: parts.MonthGrid,
  YearGrid: parts.YearGrid,
  GridBody: parts.GridBody,
  GridRow: parts.GridRow,
  Cell: parts.Cell,
  Month: parts.Month,
  Year: parts.Year,
}
