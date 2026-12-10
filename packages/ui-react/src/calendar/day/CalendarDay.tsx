'use client'
import * as React from 'react'
import type { CalendarDayPartState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { formatDayNumber, parseDate } from '@hamur/ui-core'
import { useCalendarGridContext } from '../grid/CalendarGridContext'
import { CalendarCellContext } from './CalendarCellContext'
import { usePart, useSelect } from '../../internals/primitive'
import { selectCalendarLocale, useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * The content of a `Calendar.Cell`: the day number, for styling. It is presentational (no role,
 * no tab stop): the cell holds focus and the state. It carries the same `data-*` attributes as
 * the cell and renders nothing for an outside day that another visible month shows.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarDay = function CalendarDay(componentProps: CalendarDay.Props) {
  const instance = useCalendarInstance()
  const locale = useSelect(instance, selectCalendarLocale)
  const { month } = useCalendarGridContext()
  const cell = React.useContext(CalendarCellContext)
  const partKey = React.useId()
  if (cell === undefined) {
    throw new Error(
      'Base UI: CalendarCellContext is missing. Calendar.Day must be placed within <Calendar.Cell>.',
    )
  }
  const { children } = componentProps
  return usePart(
    instance,
    'day',
    {
      ...componentProps,
      partKey,
      date: cell.date,
      gridMonth: month,
      children: children ?? formatDayNumber(locale, parseDate(cell.date)?.day ?? 0),
    },
    'span',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarDay.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CalendarDayState extends CalendarDayPartState {}

export interface CalendarDayProps extends BaseUIComponentProps<'span', CalendarDayState> {}

export namespace CalendarDay {
  export type State = CalendarDayState
  export type Props = CalendarDayProps
}
