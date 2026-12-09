'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useCalendarInstance } from '../../internals/calendar/calendar'

/**
 * Shows the next month(s). It is `aria-disabled`, not `disabled`, at the `max` bound, so it
 * keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Calendar](https://base-ui.com/react/components/calendar)
 */
export const CalendarNextButton = function CalendarNextButton(
  componentProps: CalendarNextButton.Props,
) {
  return usePart(useCalendarInstance(), 'nextButton', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<CalendarNextButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface CalendarNextButtonState {
  /**
   * Whether there is no later month to show.
   */
  disabled: boolean
}

export interface CalendarNextButtonProps extends BaseUIComponentProps<
  'button',
  CalendarNextButtonState
> {}

export namespace CalendarNextButton {
  export type State = CalendarNextButtonState
  export type Props = CalendarNextButtonProps
}
