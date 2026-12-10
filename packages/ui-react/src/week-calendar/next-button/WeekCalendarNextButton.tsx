'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useWeekCalendarInstance } from '../../internals/week-calendar/weekCalendar'

/**
 * Shows the next month. It is `aria-disabled`, not `disabled`, at the `max` bound, so it keeps
 * focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Week Calendar](https://base-ui.com/react/components/week-calendar)
 */
export const WeekCalendarNextButton = function WeekCalendarNextButton(
  componentProps: WeekCalendarNextButton.Props,
) {
  return usePart(useWeekCalendarInstance(), 'nextButton', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<WeekCalendarNextButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface WeekCalendarNextButtonState {
  /**
   * Whether there is no later month to show.
   */
  disabled: boolean
}

export interface WeekCalendarNextButtonProps extends BaseUIComponentProps<
  'button',
  WeekCalendarNextButtonState
> {}

export namespace WeekCalendarNextButton {
  export type State = WeekCalendarNextButtonState
  export type Props = WeekCalendarNextButtonProps
}
