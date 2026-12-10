'use client'
import * as React from 'react'
import type { CalendarMonthGridData } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { getCalendarMonthGridData, isCalendarViewShown } from '@hamur/ui-dom/calendar-primitive'
import { CalendarGridContext } from '../grid/CalendarGridContext'
import { usePart, useSelect } from '../../internals/primitive'
import { selectCalendarModel, useCalendarInstance } from '../../internals/calendar/calendar'

const MONTH_GRID_CONTEXT = { unit: 'month' as const, month: '' }

/**
 * The grid of the months of one year. Its children are a function of the year: `rows` (the
 * months of each row, `columns` long), `year` and `label`. It renders only while the month view
 * is shown, and never in a year calendar.
 * Renders a `<table>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarMonthGrid = function CalendarMonthGrid(
  componentProps: CalendarMonthGrid.Props,
) {
  const instance = useCalendarInstance()
  const model = useSelect(instance, selectCalendarModel)
  const partKey = React.useId()
  const { children, offset = 0 } = componentProps
  const shown = isCalendarViewShown(model, 'month')
  const grid = shown ? getCalendarMonthGridData(model, offset) : null
  const context = MONTH_GRID_CONTEXT
  const element = usePart(
    instance,
    'monthGrid',
    {
      ...componentProps,
      partKey,
      children: typeof children === 'function' ? (grid ? children(grid as never) : null) : children,
    },
    'table',
  )
  return element ? (
    <CalendarGridContext.Provider value={context}>{element}</CalendarGridContext.Provider>
  ) : null
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarMonthGrid.Props, 'ref'> & React.RefAttributes<HTMLTableElement>
>

export interface CalendarMonthGridState {
  /**
   * The year of the grid, `YYYY`.
   */
  year: string
}

export interface CalendarMonthGridProps extends Omit<
  BaseUIComponentProps<'table', CalendarMonthGridState>,
  'children'
> {
  /**
   * Which of the visible years this grid shows: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  /**
   * The content, or a function of the year's rows of months.
   */
  children?: React.ReactNode | ((grid: CalendarMonthGridData) => React.ReactNode) | undefined
}

export namespace CalendarMonthGrid {
  export type State = CalendarMonthGridState
  export type Props = CalendarMonthGridProps
  export type Data = CalendarMonthGridData
}
