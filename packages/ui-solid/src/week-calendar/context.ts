import { createPartContext } from '../internals/context'

export interface WeekCalendarGridContext {
  /** The month of the Grid, `YYYY-MM`. */
  readonly month: string
}

const grid = createPartContext<WeekCalendarGridContext>('')

export const WeekCalendarGridContextProvider = grid.Context
export const useWeekCalendarGridContext = grid.useOptional

export interface WeekCalendarRowContext {
  /** The first day of the Row's week. */
  readonly value: string
}

const row = createPartContext<WeekCalendarRowContext>('')

export const WeekCalendarRowContextProvider = row.Context
export const useWeekCalendarRowContext = row.useOptional

export interface WeekCalendarCellContext {
  readonly date: string
}

const cell = createPartContext<WeekCalendarCellContext>(
  'Base UI: WeekCalendarCellContext is missing. WeekCalendar.Day must be placed within <WeekCalendar.Cell>.',
)

export const WeekCalendarCellContextProvider = cell.Context
export const useWeekCalendarCellContext = cell.use
