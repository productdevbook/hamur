'use client'
import * as React from 'react'
import { getWeekCalendarWeekdayLabel } from '@hamur/ui-dom/week-calendar'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  selectWeekCalendarModel,
  useWeekCalendarInstance,
} from '../../internals/week-calendar/weekCalendar'

/**
 * The name of a weekday above its column. `abbr` and `aria-label` are the long name.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarHeaderCell = function WeekCalendarHeaderCell(
  componentProps: WeekCalendarHeaderCell.Props,
) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const partKey = React.useId()
  const { children, weekday } = componentProps
  return usePart(
    instance,
    'headerCell',
    {
      ...componentProps,
      partKey,
      children: children ?? getWeekCalendarWeekdayLabel(model, weekday),
    },
    'th',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarHeaderCell.Props, 'ref'> & React.RefAttributes<HTMLTableCellElement>
>

export interface WeekCalendarHeaderCellState {}

export interface WeekCalendarHeaderCellProps extends BaseUIComponentProps<
  'th',
  WeekCalendarHeaderCellState
> {
  /**
   * The weekday of the column: 0 is Sunday, 6 is Saturday. `weekdays[n].index` of the grid.
   */
  weekday: number
}

export namespace WeekCalendarHeaderCell {
  export type State = WeekCalendarHeaderCellState
  export type Props = WeekCalendarHeaderCellProps
}
