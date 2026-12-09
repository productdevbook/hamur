import { getContext, setContext } from 'svelte'
import type { CalendarUnit } from '@hamur/ui-core'

export interface CalendarGridContext {
  /** The unit of the grid's cells. */
  readonly unit: CalendarUnit
  /** The month of a day grid, `YYYY-MM`; empty in a month or year grid. */
  readonly month: string
}

const gridKey = Symbol('CalendarGrid')

export const setCalendarGridContext = (context: CalendarGridContext) => setContext(gridKey, context)

export function useCalendarGridContext() {
  const context = getContext<CalendarGridContext | undefined>(gridKey)
  if (context === undefined) {
    throw new Error(
      'Base UI: CalendarGridContext is missing. Cell, Day, Month and Year must be placed within <Calendar.Grid>, <Calendar.MonthGrid> or <Calendar.YearGrid>.',
    )
  }
  return context
}

export interface CalendarCellContext {
  /** The cell's value: a date, a month or a year. */
  readonly date: string
  /** The unit of the cell's value. */
  readonly unit: CalendarUnit
}

const cellKey = Symbol('CalendarCell')

export const setCalendarCellContext = (context: CalendarCellContext) => setContext(cellKey, context)

export const useOptionalCalendarCellContext = () =>
  getContext<CalendarCellContext | undefined>(cellKey)

export function useCalendarCellContext() {
  const context = getContext<CalendarCellContext | undefined>(cellKey)
  if (context === undefined) {
    throw new Error(
      'Base UI: CalendarCellContext is missing. Calendar.Day must be placed within <Calendar.Cell>.',
    )
  }
  return context
}

const labelKey = Symbol('CalendarLabel')

/** The text a part shows when it has no children, read by `CalendarLabel`. */
export const setCalendarLabel = (label: () => string) => setContext(labelKey, label)
export const useCalendarLabel = () => getContext<() => string>(labelKey)
