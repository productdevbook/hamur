import type { CalendarUnit } from '@hamur/ui-core'
import { createPartContext } from '../internals/context'

export interface CalendarGridContext {
  /** The unit of the grid's cells. */
  readonly unit: CalendarUnit
  /** The month of a day grid, `YYYY-MM`; empty in a month or year grid. */
  readonly month: string
}

const grid = createPartContext<CalendarGridContext>(
  'Base UI: CalendarGridContext is missing. Cell, Day, Month and Year must be placed within <Calendar.Grid>, <Calendar.MonthGrid> or <Calendar.YearGrid>.',
)

export const CalendarGridContextProvider = grid.Context
export const useCalendarGridContext = grid.use

export interface CalendarCellContext {
  /** The cell's value: a date, a month or a year. */
  readonly date: string
  /** The unit of the cell's value; `null` for a Cell without one valid unit. */
  readonly unit: CalendarUnit | null
}

const cell = createPartContext<CalendarCellContext>(
  'Base UI: CalendarCellContext is missing. Calendar.Day must be placed within <Calendar.Cell>.',
)

export const CalendarCellContextProvider = cell.Context
export const useCalendarCellContext = cell.use
export const useOptionalCalendarCellContext = cell.useOptional
