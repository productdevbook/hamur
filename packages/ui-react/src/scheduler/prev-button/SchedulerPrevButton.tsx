'use client'
import type * as React from 'react'
import { useSchedulerNavigationButton } from '../navigation/useSchedulerNavigationButton'
import type {
  SchedulerNavigationButtonProps,
  SchedulerNavigationButtonState,
} from '../navigation/useSchedulerNavigationButton'

/**
 * Moves the range back: a day, a week, a month or the agenda's days.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerPrevButton = function SchedulerPrevButton(
  componentProps: SchedulerPrevButton.Props,
) {
  return useSchedulerNavigationButton('previous', componentProps)
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerPrevButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SchedulerPrevButtonState extends SchedulerNavigationButtonState {}

export interface SchedulerPrevButtonProps extends SchedulerNavigationButtonProps {}

export namespace SchedulerPrevButton {
  export type State = SchedulerPrevButtonState
  export type Props = SchedulerPrevButtonProps
}
