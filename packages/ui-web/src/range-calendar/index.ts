import { rangeCalendarPrimitive, rangeCalendarTags } from '@hamur/ui-dom/range-calendar'
import { defineCalendarParts } from '../internals/calendar'
import type { Elements } from '../internals/primitive'

type Parts = Elements<typeof rangeCalendarPrimitive, typeof rangeCalendarTags>

const parts: Parts = defineCalendarParts(rangeCalendarPrimitive, rangeCalendarTags)

/**
 * A calendar that selects a range of dates: the first press sets the start, the second commits
 * the range. Values are `{ start, end }` with ISO 8601 strings.
 * Form-associated: the form gets its value under its `name`.
 */
export const RangeCalendar: Pick<
  Parts,
  | 'Root'
  | 'PrevButton'
  | 'NextButton'
  | 'Heading'
  | 'ViewTrigger'
  | 'Grid'
  | 'MonthGrid'
  | 'YearGrid'
  | 'GridHeader'
  | 'HeaderCell'
  | 'GridBody'
  | 'GridRow'
  | 'Cell'
  | 'Day'
  | 'Month'
  | 'Year'
> = {
  Root: parts.Root,
  PrevButton: parts.PrevButton,
  NextButton: parts.NextButton,
  Heading: parts.Heading,
  ViewTrigger: parts.ViewTrigger,
  Grid: parts.Grid,
  MonthGrid: parts.MonthGrid,
  YearGrid: parts.YearGrid,
  GridHeader: parts.GridHeader,
  HeaderCell: parts.HeaderCell,
  GridBody: parts.GridBody,
  GridRow: parts.GridRow,
  Cell: parts.Cell,
  Day: parts.Day,
  Month: parts.Month,
  Year: parts.Year,
}
