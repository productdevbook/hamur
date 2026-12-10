'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { createCalendarSection } from '../../internals/calendar/calendarSection'

/**
 * The header of a grid: put a `Calendar.GridRow` of `Calendar.HeaderCell` in it.
 * Renders a `<thead>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarGridHeader = createCalendarSection(
  'gridHeader',
  'thead',
) as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarGridHeader.Props, 'ref'> & React.RefAttributes<HTMLTableSectionElement>
>

export interface CalendarGridHeaderState {}

export interface CalendarGridHeaderProps extends BaseUIComponentProps<
  'thead',
  CalendarGridHeaderState
> {}

export namespace CalendarGridHeader {
  export type State = CalendarGridHeaderState
  export type Props = CalendarGridHeaderProps
}
