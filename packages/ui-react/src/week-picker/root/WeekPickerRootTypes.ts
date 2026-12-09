import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { WeekCalendarRootChangeEventDetails } from '../../week-calendar/root/WeekCalendarRoot'

export type WeekPickerRootChangeEventReason = 'pointer' | 'keyboard'

export type WeekPickerRootChangeEventDetails = WeekCalendarRootChangeEventDetails

export type WeekPickerVisibleMonthChangeEventDetails = BaseUIChangeEventDetails<
  'pointer' | 'keyboard' | 'none'
>
