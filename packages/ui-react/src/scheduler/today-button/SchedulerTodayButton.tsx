'use client'
import type * as React from 'react'
import { useSchedulerNavigationButton } from '../navigation/useSchedulerNavigationButton'
import type {
  SchedulerNavigationButtonProps,
  SchedulerNavigationButtonState,
} from '../navigation/useSchedulerNavigationButton'

/**
 * Moves the range to the one that holds today.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerTodayButton = function SchedulerTodayButton(
  componentProps: SchedulerTodayButton.Props,
) {
  return useSchedulerNavigationButton('today', componentProps)
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerTodayButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SchedulerTodayButtonState extends SchedulerNavigationButtonState {}

export interface SchedulerTodayButtonProps extends SchedulerNavigationButtonProps {}

export namespace SchedulerTodayButton {
  export type State = SchedulerTodayButtonState
  export type Props = SchedulerTodayButtonProps
}
