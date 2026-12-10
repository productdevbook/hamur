'use client'
import * as React from 'react'
import type { CalendarGrid as CalendarGridData } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { getCalendarGridData, isCalendarViewShown } from '@hamur/ui-dom/calendar-primitive'
import { CalendarGridContext } from './CalendarGridContext'
import { usePart, useSelect } from '../../internals/primitive'
import { selectCalendarModel, useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * The grid of one month. Its children are a function of the month: `weeks` (the days of each
 * week), `weekdays` (the header cells, starting with the first day of the week), `month` and
 * `label`. It renders only while the day view is shown.
 * Renders a `<table>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarGrid = function CalendarGrid(componentProps: CalendarGrid.Props) {
  const instance = useCalendarInstance()
  const model = useSelect(instance, selectCalendarModel)
  const partKey = React.useId()
  const { children, offset = 0 } = componentProps
  const shown = isCalendarViewShown(model, 'day')
  const grid = shown ? getCalendarGridData(model, offset) : null
  const month = grid?.month ?? ''
  const context = React.useMemo(() => ({ unit: 'day' as const, month }), [month])
  const element = usePart(
    instance,
    'grid',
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
  Omit<CalendarGrid.Props, 'ref'> & React.RefAttributes<HTMLTableElement>
>

export interface CalendarGridState {
  /**
   * The month of the grid, `YYYY-MM`.
   */
  month: string
}

export interface CalendarGridProps extends Omit<
  BaseUIComponentProps<'table', CalendarGridState>,
  'children'
> {
  /**
   * Which of the visible months this grid shows: 0 is the first.
   * @default 0
   */
  offset?: number | undefined
  /**
   * The content, or a function of the month's weeks and weekdays.
   */
  children?: React.ReactNode | ((grid: CalendarGridData) => React.ReactNode) | undefined
}

export namespace CalendarGrid {
  export type State = CalendarGridState
  export type Props = CalendarGridProps
}
