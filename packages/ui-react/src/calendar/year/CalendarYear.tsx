'use client'
import * as React from 'react'
import type { CalendarPeriodPartState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { getCalendarPeriodText } from '@hamur/ui-core'
import { CalendarCellContext } from '../day/CalendarCellContext'
import { usePart, useSelect } from '../../internals/primitive'
import { selectCalendarLocale, useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * The content of a year `Calendar.Cell`: the year in the locale's digits, for styling. It is
 * presentational (no role, no tab stop): the cell holds focus and the state. It carries the same
 * `data-*` attributes as the cell, and none inside a Cell of another unit.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarYear = function CalendarYear(componentProps: CalendarYear.Props) {
  const instance = useCalendarInstance()
  const locale = useSelect(instance, selectCalendarLocale)
  const cell = React.useContext(CalendarCellContext)
  const partKey = React.useId()
  const { children } = componentProps
  return usePart(
    instance,
    'year',
    {
      ...componentProps,
      partKey,
      cellUnit: cell?.unit,
      cellValue: cell?.date,
      children:
        children ??
        (cell?.unit === 'year' && cell.date
          ? getCalendarPeriodText(locale, 'year', cell.date)
          : null),
    },
    'span',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarYear.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface CalendarYearState extends CalendarPeriodPartState {}

export interface CalendarYearProps extends BaseUIComponentProps<'span', CalendarYearState> {}

export namespace CalendarYear {
  export type State = CalendarYearState
  export type Props = CalendarYearProps
}
