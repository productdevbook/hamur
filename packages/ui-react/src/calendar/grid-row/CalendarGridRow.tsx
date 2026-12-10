'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { createCalendarSection } from '../../internals/calendar/calendarSection'

/**
 * A row of a grid: a week, or the row of weekday names.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarGridRow = createCalendarSection(
  'gridRow',
  'tr',
) as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarGridRow.Props, 'ref'> & React.RefAttributes<HTMLTableRowElement>
>

export interface CalendarGridRowState {}

export interface CalendarGridRowProps extends BaseUIComponentProps<'tr', CalendarGridRowState> {}

export namespace CalendarGridRow {
  export type State = CalendarGridRowState
  export type Props = CalendarGridRowProps
}
