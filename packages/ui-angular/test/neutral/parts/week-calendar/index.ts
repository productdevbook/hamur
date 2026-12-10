import {
  WeekCalendarCell,
  WeekCalendarDay,
  WeekCalendarGrid,
  WeekCalendarGridBody,
  WeekCalendarGridHeader,
  WeekCalendarGridRow,
  WeekCalendarHeaderCell,
  WeekCalendarHeading,
  WeekCalendarNextButton,
  WeekCalendarPrevButton,
  WeekCalendarRoot,
  WeekCalendarRow,
  WeekCalendarWeekNumber,
  WeekCalendarWeekNumberHeaderCell,
} from '../../../../src/week-calendar'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const ROOT_OUTPUTS: PartDef['outputs'] = {
  onValueChange: ['valueChange', (event) => [event.value, event.details]],
  onVisibleMonthChange: ['visibleMonthChange', (event) => [event.value, event.details]],
  onHighlightChange: ['highlightChange', (value) => [value]],
}

/** The parts after the root, which `WeekPicker.Calendar` takes too. */
export const WEEK_CALENDAR_PARTS = {
  PrevButton: part(WeekCalendarPrevButton, 'button'),
  NextButton: part(WeekCalendarNextButton, 'button'),
  Heading: part(WeekCalendarHeading, 'h2'),
  Grid: part(WeekCalendarGrid, 'table'),
  GridHeader: part(WeekCalendarGridHeader, 'thead'),
  GridRow: part(WeekCalendarGridRow, 'tr'),
  WeekNumberHeaderCell: part(WeekCalendarWeekNumberHeaderCell, 'th'),
  HeaderCell: part(WeekCalendarHeaderCell, 'th'),
  GridBody: part(WeekCalendarGridBody, 'tbody'),
  Row: part(WeekCalendarRow, 'tr'),
  WeekNumber: part(WeekCalendarWeekNumber, 'th'),
  Cell: part(WeekCalendarCell, 'td'),
  Day: part(WeekCalendarDay, 'span'),
}

export const WeekCalendar = {
  Root: part(WeekCalendarRoot, 'div', ROOT_OUTPUTS),
  ...WEEK_CALENDAR_PARTS,
}
