'use client'
import * as React from 'react'
import type { CalendarYearGridData } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { getCalendarYearGridData, isCalendarViewShown } from '@hamur/ui-dom/calendar-primitive'
import { CalendarGridContext } from '../grid/CalendarGridContext'
import { usePart, useSelect } from '../../internals/primitive'
import { selectCalendarModel, useCalendarInstance } from '../../internals/calendar/calendar'

const YEAR_GRID_CONTEXT = { unit: 'year' as const, month: '' }

/**
 * The grid of one page of years. Its children are a function of the page: `rows` (the years of
 * each row, `columns` long), `first`, `last` and `label`. It renders only while the year view is
 * shown.
 * Renders a `<table>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarYearGrid = function CalendarYearGrid(componentProps: CalendarYearGrid.Props) {
  const instance = useCalendarInstance()
  const model = useSelect(instance, selectCalendarModel)
  const partKey = React.useId()
  const { children, offset = 0 } = componentProps
  const shown = isCalendarViewShown(model, 'year')
  const grid = shown ? getCalendarYearGridData(model, offset) : null
  const context = YEAR_GRID_CONTEXT
  const element = usePart(
    instance,
    'yearGrid',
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
  Omit<CalendarYearGrid.Props, 'ref'> & React.RefAttributes<HTMLTableElement>
>

export interface CalendarYearGridState {
  /**
   * The first year of the page, `YYYY`.
   */
  first: string
  /**
   * The last year of the page, `YYYY`.
   */
  last: string
}

export interface CalendarYearGridProps extends Omit<
  BaseUIComponentProps<'table', CalendarYearGridState>,
  'children'
> {
  /**
   * Which of the visible pages this grid shows: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  /**
   * The content, or a function of the page's rows of years.
   */
  children?: React.ReactNode | ((grid: CalendarYearGridData) => React.ReactNode) | undefined
}

export namespace CalendarYearGrid {
  export type State = CalendarYearGridState
  export type Props = CalendarYearGridProps
  export type Data = CalendarYearGridData
}
