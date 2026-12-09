import type { REASONS } from '@hamur/ui-core'
import type { ChangeEventDetails, DateString, MonthString } from '@hamur/ui-core'
import type { WeekCalendarRootChangeEventDetails } from '../week-calendar/types'

export type WeekPickerRootChangeEventDetails = WeekCalendarRootChangeEventDetails

export type WeekPickerVisibleMonthChangeEventDetails = ChangeEventDetails<
  typeof REASONS.pointer | typeof REASONS.keyboard | typeof REASONS.none
>

/** `valueChange`: the chosen week's first day, or `null`. */
export interface WeekPickerValueChangeEvent {
  value: DateString | null
  details: WeekPickerRootChangeEventDetails
}

/** `visibleMonthChange`: the month the calendar shows. */
export interface WeekPickerVisibleMonthChangeEvent {
  value: MonthString
  details: WeekPickerVisibleMonthChangeEventDetails
}
