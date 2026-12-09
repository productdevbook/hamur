'use client'
import * as React from 'react'
import type { CalendarUnit } from '@hamur/ui-core'

export interface CalendarGridContext {
  /** The unit of the grid's cells. */
  unit: CalendarUnit
  /** The month of a day grid, `YYYY-MM`; empty in a month or year grid. */
  month: string
}

export const CalendarGridContext = React.createContext<CalendarGridContext | undefined>(undefined)

export function useCalendarGridContext() {
  const context = React.useContext(CalendarGridContext)
  if (context === undefined) {
    throw new Error(
      'Base UI: CalendarGridContext is missing. Cell, Day, Month and Year must be placed within <Calendar.Grid>, <Calendar.MonthGrid> or <Calendar.YearGrid>.',
    )
  }
  return context
}
