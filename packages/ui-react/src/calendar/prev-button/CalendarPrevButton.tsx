'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * Shows the previous month(s). It is `aria-disabled`, not `disabled`, at the `min` bound, so it
 * keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarPrevButton = function CalendarPrevButton(
  componentProps: CalendarPrevButton.Props,
) {
  return usePart(useCalendarInstance(), 'prevButton', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarPrevButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface CalendarPrevButtonState {
  /**
   * Whether there is no earlier month to show.
   */
  disabled: boolean
}

export interface CalendarPrevButtonProps extends BaseUIComponentProps<
  'button',
  CalendarPrevButtonState
> {}

export namespace CalendarPrevButton {
  export type State = CalendarPrevButtonState
  export type Props = CalendarPrevButtonProps
}
