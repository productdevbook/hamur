'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { createCalendarSection } from '../../internals/calendar/calendarSection'

/**
 * The body of a grid: the rows of weeks.
 * Renders a `<tbody>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarGridBody = createCalendarSection(
  'gridBody',
  'tbody',
) as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarGridBody.Props, 'ref'> & React.RefAttributes<HTMLTableSectionElement>
>

export interface CalendarGridBodyState {}

export interface CalendarGridBodyProps extends BaseUIComponentProps<
  'tbody',
  CalendarGridBodyState
> {}

export namespace CalendarGridBody {
  export type State = CalendarGridBodyState
  export type Props = CalendarGridBodyProps
}
