import {
  ISO_WEEK_RULE,
  formatWeekString,
  getWeekOfDate,
  getWeekRule,
  getWeekStart,
  getWeeksInWeekYear,
  parseWeekString,
} from '@hamur/ui-core'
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
} from './parts'

export {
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
}
export {
  WeekCalendarCellDataAttributes,
  WeekCalendarDayDataAttributes,
  WeekCalendarRootDataAttributes,
  WeekCalendarRowDataAttributes,
  WeekCalendarWeekNumberDataAttributes,
} from './parts'
export type {
  WeekCalendarCellState,
  WeekCalendarDayState,
  WeekCalendarGridState,
  WeekCalendarNavButtonState,
  WeekCalendarRootChangeEventDetails,
  WeekCalendarRootChangeEventReason,
  WeekCalendarRootState,
  WeekCalendarRootVisibleMonthChangeEventDetails,
  WeekCalendarRowState,
  WeekCalendarWeekNumberState,
} from './parts'
export type {
  Week,
  WeekRule,
  WeekRuleName,
  WeekCalendarGrid as WeekCalendarGridData,
  WeekCalendarGridWeek,
  WeekCalendarLabels,
} from '@hamur/ui-core'
export {
  ISO_WEEK_RULE,
  formatWeekString,
  getWeekOfDate,
  getWeekRule,
  getWeekStart,
  getWeeksInWeekYear,
  parseWeekString,
}

export const WeekCalendar: {
  Root: typeof WeekCalendarRoot
  PrevButton: typeof WeekCalendarPrevButton
  NextButton: typeof WeekCalendarNextButton
  Heading: typeof WeekCalendarHeading
  Grid: typeof WeekCalendarGrid
  GridHeader: typeof WeekCalendarGridHeader
  GridRow: typeof WeekCalendarGridRow
  WeekNumberHeaderCell: typeof WeekCalendarWeekNumberHeaderCell
  HeaderCell: typeof WeekCalendarHeaderCell
  GridBody: typeof WeekCalendarGridBody
  Row: typeof WeekCalendarRow
  WeekNumber: typeof WeekCalendarWeekNumber
  Cell: typeof WeekCalendarCell
  Day: typeof WeekCalendarDay
  ISO_WEEK_RULE: typeof ISO_WEEK_RULE
  formatWeekString: typeof formatWeekString
  getWeekOfDate: typeof getWeekOfDate
  getWeekRule: typeof getWeekRule
  getWeekStart: typeof getWeekStart
  getWeeksInWeekYear: typeof getWeeksInWeekYear
  parseWeekString: typeof parseWeekString
} = {
  Root: WeekCalendarRoot,
  PrevButton: WeekCalendarPrevButton,
  NextButton: WeekCalendarNextButton,
  Heading: WeekCalendarHeading,
  Grid: WeekCalendarGrid,
  GridHeader: WeekCalendarGridHeader,
  GridRow: WeekCalendarGridRow,
  WeekNumberHeaderCell: WeekCalendarWeekNumberHeaderCell,
  HeaderCell: WeekCalendarHeaderCell,
  GridBody: WeekCalendarGridBody,
  Row: WeekCalendarRow,
  WeekNumber: WeekCalendarWeekNumber,
  Cell: WeekCalendarCell,
  Day: WeekCalendarDay,
  ISO_WEEK_RULE,
  formatWeekString,
  getWeekOfDate,
  getWeekRule,
  getWeekStart,
  getWeeksInWeekYear,
  parseWeekString,
}
