export * as WeekCalendar from './index.parts'
export type {
  WeekCalendarRootProps,
  WeekCalendarRootSharedProps,
  WeekCalendarRootState,
  WeekCalendarRootChangeEventDetails,
  WeekCalendarRootChangeEventReason,
  WeekCalendarRootVisibleMonthChangeEventDetails,
  WeekCalendarRootVisibleMonthChangeEventReason,
} from './WeekCalendarRoot'
export type {
  WeekCalendarPrevButtonProps,
  WeekCalendarPrevButtonState,
  WeekCalendarNextButtonProps,
  WeekCalendarNextButtonState,
  WeekCalendarHeadingProps,
  WeekCalendarHeadingState,
  WeekCalendarGridProps,
  WeekCalendarGridState,
  WeekCalendarWeekNumberHeaderCellProps,
  WeekCalendarWeekNumberHeaderCellState,
  WeekCalendarHeaderCellProps,
  WeekCalendarHeaderCellState,
  WeekCalendarRowProps,
  WeekCalendarRowState,
  WeekCalendarWeekNumberProps,
  WeekCalendarWeekNumberState,
  WeekCalendarCellProps,
  WeekCalendarCellState,
  WeekCalendarDayProps,
  WeekCalendarDayState,
} from './WeekCalendarParts'
export type {
  CalendarGridHeaderProps as WeekCalendarGridHeaderProps,
  CalendarGridHeaderState as WeekCalendarGridHeaderState,
  CalendarGridBodyProps as WeekCalendarGridBodyProps,
  CalendarGridBodyState as WeekCalendarGridBodyState,
  CalendarGridRowProps as WeekCalendarGridRowProps,
  CalendarGridRowState as WeekCalendarGridRowState,
} from '../calendar/CalendarParts'
export type {
  Week,
  WeekRule,
  WeekRuleName,
  WeekCalendarGrid as WeekCalendarGridData,
  WeekCalendarGridWeek,
  WeekCalendarLabels,
} from '@hamur/ui-core'

export * as WeekCalendarRootDataAttributes from './WeekCalendarRootDataAttributes'
export * as WeekCalendarRowDataAttributes from './WeekCalendarRowDataAttributes'
export * as WeekCalendarWeekNumberDataAttributes from './WeekCalendarWeekNumberDataAttributes'
export * as WeekCalendarCellDataAttributes from './WeekCalendarCellDataAttributes'
export * as WeekCalendarDayDataAttributes from './WeekCalendarDayDataAttributes'
