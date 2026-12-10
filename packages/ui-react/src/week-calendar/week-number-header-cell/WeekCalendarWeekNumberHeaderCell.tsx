'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useWeekCalendarInstance } from '../../internals/week-calendar/weekCalendar'

/**
 * The header of the week number column, named "Week number". Its children are the visible text.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarWeekNumberHeaderCell = function WeekCalendarWeekNumberHeaderCell(
  componentProps: WeekCalendarWeekNumberHeaderCell.Props,
) {
  return usePart(useWeekCalendarInstance(), 'weekNumberHeaderCell', componentProps, 'th')
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarWeekNumberHeaderCell.Props, 'ref'> & React.RefAttributes<HTMLTableCellElement>
>

export interface WeekCalendarWeekNumberHeaderCellState {}

export interface WeekCalendarWeekNumberHeaderCellProps extends BaseUIComponentProps<
  'th',
  WeekCalendarWeekNumberHeaderCellState
> {}

export namespace WeekCalendarWeekNumberHeaderCell {
  export type State = WeekCalendarWeekNumberHeaderCellState
  export type Props = WeekCalendarWeekNumberHeaderCellProps
}
