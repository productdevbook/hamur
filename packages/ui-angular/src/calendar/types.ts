import type {
  CalendarGrid as CalendarGridData,
  CalendarGridDay,
  CalendarMonthGridData,
  CalendarView,
  CalendarWeekday,
  CalendarYearGridData,
  ChangeEventDetails,
  MonthString,
  REASONS,
  YearString,
} from '@hamur/ui-core'

export type CalendarRootChangeEventDetails = ChangeEventDetails<
  typeof REASONS.pointer | typeof REASONS.keyboard
>

export type CalendarRootVisibleMonthChangeEventDetails = ChangeEventDetails<
  typeof REASONS.pointer | typeof REASONS.keyboard | typeof REASONS.none
>

export type CalendarRootVisibleYearChangeEventDetails = CalendarRootVisibleMonthChangeEventDetails

export type CalendarRootViewChangeEventDetails = CalendarRootVisibleMonthChangeEventDetails

export interface CalendarValueChangeEvent<Value = any> {
  value: Value
  details: CalendarRootChangeEventDetails
}

export interface CalendarVisibleMonthChangeEvent {
  value: MonthString
  details: CalendarRootVisibleMonthChangeEventDetails
}

/** `visibleYearChange`: the first visible year, or the first year of a year calendar's page. */
export interface CalendarVisibleYearChangeEvent {
  value: YearString
  details: CalendarRootVisibleYearChangeEventDetails
}

/** `viewChange`: the view shown. */
export interface CalendarViewChangeEvent<View extends CalendarView = CalendarView> {
  value: View
  details: CalendarRootViewChangeEventDetails
}

/** The context of `<ng-template hamurCalendarGridContent let-grid>`. */
export interface CalendarGridContentContext {
  $implicit: CalendarGridData
  month: string
  label: string
  weeks: CalendarGridDay[][]
  weekdays: CalendarWeekday[]
}

/** The context of `<ng-template hamurCalendarMonthGridContent let-grid>`. */
export interface CalendarMonthGridContentContext {
  $implicit: CalendarMonthGridData
  year: string
  label: string
  rows: CalendarMonthGridData['rows']
}

/** The context of `<ng-template hamurCalendarYearGridContent let-grid>`. */
export interface CalendarYearGridContentContext {
  $implicit: CalendarYearGridData
  first: string
  last: string
  label: string
  rows: CalendarYearGridData['rows']
}
