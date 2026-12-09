import type {
  CalendarDayPartState,
  CalendarPeriodPartState,
  CalendarView,
  ChangeEventDetails,
  FieldRootState,
} from '@hamur/ui-core'
import { getCalendarMonthOptions, getCalendarYearOptions } from '@hamur/ui-core'
import type { calendarPrimitive } from '@hamur/ui-dom/calendar-primitive'
import {
  CalendarGridBody,
  CalendarGridHeader,
  CalendarGridRow,
  calendarParts,
} from '../calendar-primitive'
import type { CalendarParts, CalendarRootOf } from '../calendar-primitive'

export interface CalendarRootState extends FieldRootState {
  readOnly: boolean
  required: boolean
  multiple: boolean
  range: boolean
  empty: boolean
  view: CalendarView
}

export interface CalendarDayState extends CalendarDayPartState {}
export interface CalendarCellState extends CalendarDayPartState {
  current: boolean
  hasSelection: boolean
}
export interface CalendarMonthState extends CalendarPeriodPartState {}
export interface CalendarYearState extends CalendarPeriodPartState {}
export interface CalendarGridState {
  month: string
}
export interface CalendarMonthGridState {
  year: string
}
export interface CalendarYearGridState {
  first: string
  last: string
}
export interface CalendarNavButtonState {
  disabled: boolean
}
export interface CalendarViewTriggerState {
  view: CalendarView
  disabled: boolean
}

export type CalendarRootChangeEventDetails = ChangeEventDetails
export type CalendarRootVisibleMonthChangeEventDetails = ChangeEventDetails
export type CalendarRootVisibleYearChangeEventDetails = ChangeEventDetails
export type CalendarRootViewChangeEventDetails = ChangeEventDetails

export const CalendarRootDataAttributes = {
  disabled: 'data-disabled',
  readOnly: 'data-readonly',
  required: 'data-required',
  multiple: 'data-multiple',
  range: 'data-range',
  empty: 'data-empty',
  view: 'data-view',
} as const

export const CalendarDayDataAttributes = {
  selected: 'data-selected',
  today: 'data-today',
  disabled: 'data-disabled',
  unavailable: 'data-unavailable',
  outsideMonth: 'data-outside-month',
  weekend: 'data-weekend',
  highlighted: 'data-highlighted',
  rangeStart: 'data-range-start',
  rangeEnd: 'data-range-end',
  inRange: 'data-in-range',
  preview: 'data-preview',
  previewStart: 'data-preview-start',
  previewEnd: 'data-preview-end',
} as const

export const CalendarCellDataAttributes = {
  ...CalendarDayDataAttributes,
  current: 'data-current',
  hasSelection: 'data-has-selection',
  value: 'data-value',
} as const

/**
 * Groups all parts of a calendar that selects one date, or several with `multiple`. Values are
 * ISO 8601 strings such as `'2026-11-07'`. Renders a `<div>` element.
 */
export const CalendarRoot: CalendarRootOf<typeof calendarPrimitive> = calendarParts.Root

export const CalendarPrevButton: CalendarParts['PrevButton'] = calendarParts.PrevButton
export const CalendarNextButton: CalendarParts['NextButton'] = calendarParts.NextButton
export const CalendarHeading: CalendarParts['Heading'] = calendarParts.Heading
export const CalendarViewTrigger: CalendarParts['ViewTrigger'] = calendarParts.ViewTrigger
export const CalendarGrid: CalendarParts['Grid'] = calendarParts.Grid
export const CalendarMonthGrid: CalendarParts['MonthGrid'] = calendarParts.MonthGrid
export const CalendarYearGrid: CalendarParts['YearGrid'] = calendarParts.YearGrid
export const CalendarHeaderCell: CalendarParts['HeaderCell'] = calendarParts.HeaderCell
export const CalendarCell: CalendarParts['Cell'] = calendarParts.Cell
export const CalendarDay: CalendarParts['Day'] = calendarParts.Day
export const CalendarMonth: CalendarParts['Month'] = calendarParts.Month
export const CalendarYear: CalendarParts['Year'] = calendarParts.Year
export { CalendarGridBody, CalendarGridHeader, CalendarGridRow }

export type { CalendarMonthGridData, CalendarYearGridData } from '@hamur/ui-core'

export const Calendar: {
  Root: typeof CalendarRoot
  PrevButton: typeof CalendarPrevButton
  NextButton: typeof CalendarNextButton
  Heading: typeof CalendarHeading
  ViewTrigger: typeof CalendarViewTrigger
  Grid: typeof CalendarGrid
  MonthGrid: typeof CalendarMonthGrid
  YearGrid: typeof CalendarYearGrid
  GridHeader: typeof CalendarGridHeader
  HeaderCell: typeof CalendarHeaderCell
  GridBody: typeof CalendarGridBody
  GridRow: typeof CalendarGridRow
  Cell: typeof CalendarCell
  Day: typeof CalendarDay
  Month: typeof CalendarMonth
  Year: typeof CalendarYear
  getMonthOptions: typeof getCalendarMonthOptions
  getYearOptions: typeof getCalendarYearOptions
} = {
  Root: CalendarRoot,
  PrevButton: CalendarPrevButton,
  NextButton: CalendarNextButton,
  Heading: CalendarHeading,
  ViewTrigger: CalendarViewTrigger,
  Grid: CalendarGrid,
  MonthGrid: CalendarMonthGrid,
  YearGrid: CalendarYearGrid,
  GridHeader: CalendarGridHeader,
  HeaderCell: CalendarHeaderCell,
  GridBody: CalendarGridBody,
  GridRow: CalendarGridRow,
  Cell: CalendarCell,
  Day: CalendarDay,
  Month: CalendarMonth,
  Year: CalendarYear,
  getMonthOptions: getCalendarMonthOptions,
  getYearOptions: getCalendarYearOptions,
}
