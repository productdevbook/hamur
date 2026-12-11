import { yearCalendarPrimitive, yearCalendarTags } from '@hamur/ui-dom/year-calendar'
import { defineCalendarParts, singleValueRoot } from '../internals/calendar'
import type { Elements } from '../internals/primitive'

type Parts = Elements<typeof yearCalendarPrimitive, typeof yearCalendarTags>

const parts: Parts = defineCalendarParts(yearCalendarPrimitive, yearCalendarTags, singleValueRoot)

/**
 * A grid of years to choose one year, or several with `multiple`. Values are `2026`.
 * Form-associated: the form gets its value under its `name`.
 */
export const YearCalendar: Pick<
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
