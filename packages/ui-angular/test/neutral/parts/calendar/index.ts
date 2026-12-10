import {
  CalendarCell,
  CalendarDay,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarGridRow,
  CalendarHeaderCell,
  CalendarHeading,
  CalendarMonth,
  CalendarMonthGrid,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarRoot,
  CalendarViewTrigger,
  CalendarYear,
  CalendarYearGrid,
} from '../../../../src/calendar'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const ROOT_OUTPUTS: PartDef['outputs'] = {
  onValueChange: ['valueChange', (event) => [event.value, event.details]],
  onVisibleMonthChange: ['visibleMonthChange', (event) => [event.value, event.details]],
  onVisibleYearChange: ['visibleYearChange', (event) => [event.value, event.details]],
  onViewChange: ['viewChange', (event) => [event.value, event.details]],
  onHighlightChange: ['highlightChange', (value) => [value]],
}

/** The parts every calendar shares. */
export const UNIT_CALENDAR_PARTS = {
  PrevButton: part(CalendarPrevButton, 'button'),
  NextButton: part(CalendarNextButton, 'button'),
  Heading: part(CalendarHeading, 'h2'),
  YearGrid: part(CalendarYearGrid, 'table'),
  GridBody: part(CalendarGridBody, 'tbody'),
  GridRow: part(CalendarGridRow, 'tr'),
  Cell: part(CalendarCell, 'td'),
  Year: part(CalendarYear, 'span'),
}

/** The parts of the calendars that show months. */
export const MONTH_CALENDAR_PARTS = {
  ...UNIT_CALENDAR_PARTS,
  ViewTrigger: part(CalendarViewTrigger, 'button'),
  MonthGrid: part(CalendarMonthGrid, 'table'),
  Month: part(CalendarMonth, 'span'),
}

/** The parts both day calendars share. */
export const CALENDAR_PARTS = {
  ...MONTH_CALENDAR_PARTS,
  Grid: part(CalendarGrid, 'table'),
  GridHeader: part(CalendarGridHeader, 'thead'),
  HeaderCell: part(CalendarHeaderCell, 'th'),
  Day: part(CalendarDay, 'span'),
}

export const Calendar = {
  Root: part(CalendarRoot, 'div', ROOT_OUTPUTS),
  ...CALENDAR_PARTS,
}
