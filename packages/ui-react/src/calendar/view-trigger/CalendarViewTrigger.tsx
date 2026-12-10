'use client'
import type * as React from 'react'
import type { CalendarView } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * Shows the next coarser view, and from the coarsest the finest: day, month, year. It is named by
 * the heading and what a press shows ("November 2026, choose month"). It renders nothing in a
 * year calendar.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarViewTrigger = function CalendarViewTrigger(
  componentProps: CalendarViewTrigger.Props,
) {
  return usePart(useCalendarInstance(), 'viewTrigger', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarViewTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface CalendarViewTriggerState {
  /**
   * The view shown.
   */
  view: CalendarView
  /**
   * Whether the calendar is disabled.
   */
  disabled: boolean
}

export interface CalendarViewTriggerProps extends BaseUIComponentProps<
  'button',
  CalendarViewTriggerState
> {}

export namespace CalendarViewTrigger {
  export type State = CalendarViewTriggerState
  export type Props = CalendarViewTriggerProps
}
