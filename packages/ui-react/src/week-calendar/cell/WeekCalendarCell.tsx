'use client'
import * as React from 'react'
import type { DateString, WeekCellPartState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import {
  WeekCalendarCellContext,
  WeekCalendarGridContext,
  WeekCalendarRowContext,
  useWeekCalendarInstance,
} from '../../internals/week-calendar/weekCalendar'

/**
 * A day of a week, named by its full date. It is not focusable and carries no `aria-selected`:
 * the row holds focus and the selection. Put a `WeekCalendar.Day` inside for styling.
 * Renders a `<td>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarCell = function WeekCalendarCell(componentProps: WeekCalendarCell.Props) {
  const instance = useWeekCalendarInstance()
  const gridMonth = React.useContext(WeekCalendarGridContext)
  const rowValue = React.useContext(WeekCalendarRowContext)
  const partKey = React.useId()
  const element = usePart(
    instance,
    'cell',
    { ...componentProps, partKey, gridMonth, rowValue },
    'td',
  )
  return (
    <WeekCalendarCellContext.Provider value={componentProps.date}>
      {element}
    </WeekCalendarCellContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarCell.Props, 'ref'> & React.RefAttributes<HTMLTableCellElement>
>

export interface WeekCalendarCellState extends WeekCellPartState {}

export interface WeekCalendarCellProps extends BaseUIComponentProps<'td', WeekCalendarCellState> {
  /**
   * The date of the cell, `'2026-11-08'`. A day of the grid's `weeks`.
   */
  date: DateString
}

export namespace WeekCalendarCell {
  export type State = WeekCalendarCellState
  export type Props = WeekCalendarCellProps
}
