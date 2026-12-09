'use client'
import * as React from 'react'
import type { CalendarDayPartState, DateString, MonthString, YearString } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { resolveCalendarCellUnit } from '@hamur/ui-dom/calendar'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { CalendarCellContext } from '../day/CalendarCellContext'
import { usePart } from '../../internals/primitive'
import { useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * A cell of a grid, and the focus holder of its date, month or year (APG): it is the roving tab
 * stop, carries `aria-selected`, `aria-disabled` and `aria-current`, is named by the full value,
 * and is pressed by click, Enter and Space. It takes exactly one of `date`, `month` and `year`, the
 * unit of its grid. Put a `Calendar.Day`, `Calendar.Month` or `Calendar.Year` inside for styling.
 * Renders a `<td>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarCell = function CalendarCell(componentProps: CalendarCell.Props) {
  const instance = useCalendarInstance()
  const grid = useCalendarGridContext()
  const partKey = React.useId()
  const { date, month, year } = componentProps
  const resolved = resolveCalendarCellUnit({ date, month, year }, grid.unit, undefined, false)
  const contextValue = React.useMemo(
    () => (resolved ? { date: resolved.value, unit: resolved.unit } : undefined),
    [resolved?.value, resolved?.unit],
  )
  const element = usePart(
    instance,
    'cell',
    { ...componentProps, partKey, gridUnit: grid.unit, gridMonth: grid.month },
    'td',
  )
  return <CalendarCellContext.Provider value={contextValue}>{element}</CalendarCellContext.Provider>
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarCell.Props, 'ref'> & React.RefAttributes<HTMLTableCellElement>
>

export interface CalendarCellState extends CalendarDayPartState {
  /**
   * Whether the cell is the current month or year.
   */
  current: boolean
  /**
   * Whether the cell shows a finer view and its period holds a selected value.
   */
  hasSelection: boolean
}

export interface CalendarCellProps extends BaseUIComponentProps<'td', CalendarCellState> {
  /**
   * The date of the cell, `'2026-11-07'`. A day of the grid's `weeks`.
   */
  date?: DateString | undefined
  /**
   * The month of the cell, `'2026-11'`. A month of the MonthGrid's `rows`.
   */
  month?: MonthString | undefined
  /**
   * The year of the cell, `'2026'`. A year of the YearGrid's `rows`.
   */
  year?: YearString | undefined
}

export namespace CalendarCell {
  export type State = CalendarCellState
  export type Props = CalendarCellProps
}
