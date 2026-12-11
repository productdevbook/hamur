import { getCalendarMonthOptions, getCalendarYearOptions } from '@hamur/ui-core'
import { calendarPrimitive, calendarTags } from '@hamur/ui-dom/calendar-primitive'
import { defineCalendarParts, singleValueRoot } from '../internals/calendar'
import type { Elements } from '../internals/primitive'

type Parts = Elements<typeof calendarPrimitive, typeof calendarTags>

const parts: Parts = defineCalendarParts(calendarPrimitive, calendarTags, singleValueRoot)

/**
 * A calendar that selects one date, or several with `multiple`: `<hamur-calendar>` around its
 * Previous and Next buttons, Headings and Grids. Values are ISO 8601 strings such as `2026-11-07`.
 * Form-associated: the form gets its value under its `name`.
 */
export const Calendar: Pick<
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
> & {
  getMonthOptions: typeof getCalendarMonthOptions
  getYearOptions: typeof getCalendarYearOptions
} = {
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
  getMonthOptions: getCalendarMonthOptions,
  getYearOptions: getCalendarYearOptions,
}
