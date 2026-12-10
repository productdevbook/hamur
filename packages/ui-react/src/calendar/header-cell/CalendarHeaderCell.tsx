'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { getWeekdayName } from '@hamur/ui-core'
import { usePart, useSelect } from '../../internals/primitive'
import { selectCalendarLocale, useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * The name of a weekday above its column. `abbr` is the long name.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarHeaderCell = function CalendarHeaderCell(
  componentProps: CalendarHeaderCell.Props,
) {
  const instance = useCalendarInstance()
  const locale = useSelect(instance, selectCalendarLocale)
  const partKey = React.useId()
  const { children, weekday } = componentProps
  return usePart(
    instance,
    'headerCell',
    { ...componentProps, partKey, children: children ?? getWeekdayName(locale, weekday, 'short') },
    'th',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarHeaderCell.Props, 'ref'> & React.RefAttributes<HTMLTableCellElement>
>

export interface CalendarHeaderCellState {}

export interface CalendarHeaderCellProps extends BaseUIComponentProps<
  'th',
  CalendarHeaderCellState
> {
  /**
   * The weekday of the column: 0 is Sunday, 6 is Saturday. `weekdays[n].index` of the grid.
   */
  weekday: number
}

export namespace CalendarHeaderCell {
  export type State = CalendarHeaderCellState
  export type Props = CalendarHeaderCellProps
}
