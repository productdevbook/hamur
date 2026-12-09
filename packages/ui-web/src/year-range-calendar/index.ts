import {
  yearRangeCalendarPrimitive,
  yearRangeCalendarTags,
} from '@hamur/ui-dom/year-range-calendar'
import { defineCalendarParts } from '../internals/calendar'
import type { Elements } from '../internals/primitive'

type Parts = Elements<typeof yearRangeCalendarPrimitive, typeof yearRangeCalendarTags>

const parts: Parts = defineCalendarParts(yearRangeCalendarPrimitive, yearRangeCalendarTags)

/**
 * A grid of years to choose a range of years. Values are `{ start, end }` of `2026`.
 * Form-associated: the form gets its value under its `name`.
 */
export const YearRangeCalendar: Pick<
  Parts,
  | 'Root'
  | 'PrevButton'
  | 'NextButton'
  | 'Heading'
  | 'YearGrid'
  | 'GridBody'
  | 'GridRow'
  | 'Cell'
  | 'Year'
> = {
  Root: parts.Root,
  PrevButton: parts.PrevButton,
  NextButton: parts.NextButton,
  Heading: parts.Heading,
  YearGrid: parts.YearGrid,
  GridBody: parts.GridBody,
  GridRow: parts.GridRow,
  Cell: parts.Cell,
  Year: parts.Year,
}
