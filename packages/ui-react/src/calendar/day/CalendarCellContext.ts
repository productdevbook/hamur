'use client'
import * as React from 'react'
import type { CalendarUnit } from '@hamur/ui-core'

export interface CalendarCellContext {
  /** The cell's value: a date, a month or a year. */
  date: string
  /** The unit of the cell's value. */
  unit: CalendarUnit
}

export const CalendarCellContext = React.createContext<CalendarCellContext | undefined>(undefined)
