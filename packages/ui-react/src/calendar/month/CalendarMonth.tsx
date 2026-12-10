'use client'
import * as React from 'react'
import type { CalendarPeriodPartState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { getCalendarPeriodText } from '@hamur/ui-core'
import { CalendarCellContext } from '../day/CalendarCellContext'
import { usePart, useSelect } from '../../internals/primitive'
import { selectCalendarLocale, useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * The content of a month `Calendar.Cell`: the short month name, for styling. It is presentational
 * (no role, no tab stop): the cell holds focus and the state. It carries the same `data-*`
 * attributes as the cell, and none inside a Cell of another unit.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarMonth = function CalendarMonth(componentProps: CalendarMonth.Props) {
  const instance = useCalendarInstance()
  const locale = useSelect(instance, selectCalendarLocale)
  const cell = React.useContext(CalendarCellContext)
  const partKey = React.useId()
  const { children } = componentProps
  return usePart(
    instance,
    'month',
    {
      ...componentProps,
      partKey,
      cellUnit: cell?.unit,
      cellValue: cell?.date,
      children:
        children ??
        (cell?.unit === 'month' && cell.date
          ? getCalendarPeriodText(locale, 'month', cell.date)
          : null),
    },
    'span',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarMonth.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CalendarMonthState extends CalendarPeriodPartState {}

export interface CalendarMonthProps extends BaseUIComponentProps<'span', CalendarMonthState> {}

export namespace CalendarMonth {
  export type State = CalendarMonthState
  export type Props = CalendarMonthProps
}
