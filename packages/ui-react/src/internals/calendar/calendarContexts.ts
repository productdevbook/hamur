'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'

/**
 * The instance of the calendar the parts are placed in. The six calendars share their parts, so
 * the six Roots provide it.
 */
export const CalendarContext = React.createContext<AnyInstance | null>(null)

/** The instance of the WeekCalendar the parts are placed in. */
export const WeekCalendarContext = React.createContext<AnyInstance | null>(null)
