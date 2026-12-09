'use client'
import * as React from 'react'
import type { WeekCalendarGrid as WeekCalendarGridData } from '@hamur/ui-core'
import { getWeekCalendarGridData } from '@hamur/ui-dom/week-calendar'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  WeekCalendarGridContext,
  selectWeekCalendarModel,
  useWeekCalendarInstance,
} from '../../internals/week-calendar/weekCalendar'

/**
 * The grid of the visible month, one row per week. Its children are a function of the month:
 * `weeks` (each week with its number and days), `weekdays` (the header cells, starting with the
 * first day of the week), `month` and `label`.
 * Renders a `<table>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarGrid = function WeekCalendarGrid(componentProps: WeekCalendarGrid.Props) {
  const instance = useWeekCalendarInstance()
  const model = useSelect(instance, selectWeekCalendarModel)
  const { children } = componentProps
  const grid = getWeekCalendarGridData(model)
  const element = usePart(
    instance,
    'grid',
    { ...componentProps, children: typeof children === 'function' ? children(grid) : children },
    'table',
  )
  return (
    <WeekCalendarGridContext.Provider value={grid.month}>
      {element}
    </WeekCalendarGridContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarGrid.Props, 'ref'> & React.RefAttributes<HTMLTableElement>
>

export interface WeekCalendarGridState {
  /**
   * The month of the grid, `YYYY-MM`.
   */
  month: string
}

export interface WeekCalendarGridProps extends Omit<
  BaseUIComponentProps<'table', WeekCalendarGridState>,
  'children'
> {
  /**
   * The content, or a function of the month's weeks and weekdays.
   */
  children?: React.ReactNode | ((grid: WeekCalendarGridData) => React.ReactNode) | undefined
}

export namespace WeekCalendarGrid {
  export type State = WeekCalendarGridState
  export type Props = WeekCalendarGridProps
}
