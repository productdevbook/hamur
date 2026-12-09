'use client'
import type * as React from 'react'
import { useSchedulerNavigationButton } from '../navigation/useSchedulerNavigationButton'
import type {
  SchedulerNavigationButtonProps,
  SchedulerNavigationButtonState,
} from '../navigation/useSchedulerNavigationButton'

/**
 * Moves the range forward: a day, a week, a month or the agenda's days.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerNextButton = function SchedulerNextButton(
  componentProps: SchedulerNextButton.Props,
) {
  return useSchedulerNavigationButton('next', componentProps)
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerNextButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SchedulerNextButtonState extends SchedulerNavigationButtonState {}

export interface SchedulerNextButtonProps extends SchedulerNavigationButtonProps {}

export namespace SchedulerNextButton {
  export type State = SchedulerNextButtonState
  export type Props = SchedulerNextButtonProps
}
