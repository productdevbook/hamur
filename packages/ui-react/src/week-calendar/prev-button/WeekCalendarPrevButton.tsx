'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useWeekCalendarInstance } from '../../internals/week-calendar/weekCalendar'

/**
 * Shows the previous month. It is `aria-disabled`, not `disabled`, at the `min` bound, so it keeps
 * focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarPrevButton = function WeekCalendarPrevButton(
  componentProps: WeekCalendarPrevButton.Props,
) {
  return usePart(useWeekCalendarInstance(), 'prevButton', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarPrevButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface WeekCalendarPrevButtonState {
  /**
   * Whether there is no earlier month to show.
   */
  disabled: boolean
}

export interface WeekCalendarPrevButtonProps extends BaseUIComponentProps<
  'button',
  WeekCalendarPrevButtonState
> {}

export namespace WeekCalendarPrevButton {
  export type State = WeekCalendarPrevButtonState
  export type Props = WeekCalendarPrevButtonProps
}
