'use client'
import * as React from 'react'
import type { WeekRowPartState } from '@hamur/ui-core'
import { getWeekCalendarWeekNumberLabel } from '@hamur/ui-dom/week-calendar'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  WeekCalendarRowContext,
  selectWeekCalendarModel,
  useWeekCalendarInstance,
} from '../../internals/week-calendar/weekCalendar'

/**
 * The number of the row's week, in the locale's digits, as the row's header. Named "Week 46".
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarWeekNumber = function WeekCalendarWeekNumber(
  componentProps: WeekCalendarWeekNumber.Props,
) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const rowValue = React.useContext(WeekCalendarRowContext)
  const partKey = React.useId()
  const { children } = componentProps
  return usePart(
    instance,
    'weekNumber',
    {
      ...componentProps,
      partKey,
      rowValue,
      children: children ?? getWeekCalendarWeekNumberLabel(model, rowValue),
    },
    'th',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarWeekNumber.Props, 'ref'> & React.RefAttributes<HTMLTableCellElement>
>

export interface WeekCalendarWeekNumberState extends WeekRowPartState {}

export interface WeekCalendarWeekNumberProps extends BaseUIComponentProps<
  'th',
  WeekCalendarWeekNumberState
> {}

export namespace WeekCalendarWeekNumber {
  export type State = WeekCalendarWeekNumberState
  export type Props = WeekCalendarWeekNumberProps
}
