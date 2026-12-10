import {
  monthRangeCalendarPrimitive,
  monthRangeCalendarTags,
} from '@hamur/ui-dom/month-range-calendar'
import { defineCalendarParts } from '../internals/calendar'
import type { Elements } from '../internals/primitive'

type Parts = Elements<typeof monthRangeCalendarPrimitive, typeof monthRangeCalendarTags>

const parts: Parts = defineCalendarParts(monthRangeCalendarPrimitive, monthRangeCalendarTags)

/**
 * A grid of months to choose a range of months. Values are `{ start, end }` of `2026-11`.
 * Form-associated: the form gets its value under its `name`.
 */
export const MonthRangeCalendar: Pick<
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
