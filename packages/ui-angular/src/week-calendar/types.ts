import type { REASONS } from '@hamur/ui-core'
import type { ChangeEventDetails, DateString, MonthString, Week } from '@hamur/ui-core'

export type WeekCalendarRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type WeekCalendarRootChangeEventDetails =
  ChangeEventDetails<WeekCalendarRootChangeEventReason> & {
    /** The week of the new value, `null` when the selection is cleared. */
    week: Week | null
  }

export type WeekCalendarRootVisibleMonthChangeEventDetails = ChangeEventDetails<
  typeof REASONS.pointer | typeof REASONS.keyboard | typeof REASONS.none
>

export interface WeekCalendarValueChangeEvent {
  value: DateString | null
  details: WeekCalendarRootChangeEventDetails
}

export interface WeekCalendarVisibleMonthChangeEvent {
  value: MonthString
  details: WeekCalendarRootVisibleMonthChangeEventDetails
}
