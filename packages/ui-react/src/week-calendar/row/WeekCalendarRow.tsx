'use client'
import * as React from 'react'
import type { DateString, WeekRowPartState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import {
  WeekCalendarGridContext,
  WeekCalendarRowContext,
  useWeekCalendarInstance,
} from '../../internals/week-calendar/weekCalendar'

/**
 * A week, and the thing chosen: the roving tab stop, `aria-selected` and the week's name are on
 * the row. A click anywhere in it, Enter or Space chooses the week.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarRow = function WeekCalendarRow(componentProps: WeekCalendarRow.Props) {
  const instance = useWeekCalendarInstance()
  const gridMonth = React.useContext(WeekCalendarGridContext)
  const partKey = React.useId()
  const element = usePart(instance, 'row', { ...componentProps, partKey, gridMonth }, 'tr')
  return (
    <WeekCalendarRowContext.Provider value={componentProps.value}>
      {element}
    </WeekCalendarRowContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarRow.Props, 'ref'> & React.RefAttributes<HTMLTableRowElement>
>

export interface WeekCalendarRowState extends WeekRowPartState {}

export interface WeekCalendarRowProps extends BaseUIComponentProps<'tr', WeekCalendarRowState> {
  /**
   * The week's first day, `week.start` of one of the grid's `weeks`.
   */
  value: DateString
}

export namespace WeekCalendarRow {
  export type State = WeekCalendarRowState
  export type Props = WeekCalendarRowProps
}
