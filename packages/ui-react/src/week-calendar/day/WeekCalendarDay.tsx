'use client'
import * as React from 'react'
import type { WeekCellPartState } from '@hamur/ui-core'
import { getWeekCalendarDayLabel } from '@hamur/ui-dom/week-calendar'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  WeekCalendarCellContext,
  WeekCalendarGridContext,
  WeekCalendarRowContext,
  selectWeekCalendarModel,
  useWeekCalendarInstance,
} from '../../internals/week-calendar/weekCalendar'

/**
 * The content of a `WeekCalendar.Cell`: the day number in the locale's digits, for styling. It
 * carries the same `data-*` attributes as the cell.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarDay = function WeekCalendarDay(componentProps: WeekCalendarDay.Props) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const gridMonth = React.useContext(WeekCalendarGridContext)
  const rowValue = React.useContext(WeekCalendarRowContext)
  const date = React.useContext(WeekCalendarCellContext)
  const partKey = React.useId()
  if (date === undefined) {
    throw new Error(
      'Base UI: WeekCalendarCellContext is missing. WeekCalendar.Day must be placed within <WeekCalendar.Cell>.',
    )
  }
  const { children } = componentProps
  return usePart(
    instance,
    'day',
    {
      ...componentProps,
      partKey,
      date,
      gridMonth,
      rowValue,
      children: children ?? getWeekCalendarDayLabel(model, date),
    },
    'span',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarDay.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface WeekCalendarDayState extends WeekCellPartState {}

export interface WeekCalendarDayProps extends BaseUIComponentProps<'span', WeekCalendarDayState> {}

export namespace WeekCalendarDay {
  export type State = WeekCalendarDayState
  export type Props = WeekCalendarDayProps
}
