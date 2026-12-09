'use client'
import * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useSchedulerInstance } from '../root/SchedulerRoot'

/**
 * Stands for the events of a day the app does not draw. Its press is the app's.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Scheduler](https://base-ui.com/react/components/scheduler)
 */
export const SchedulerMoreButton = function SchedulerMoreButton(
  componentProps: SchedulerMoreButton.Props,
) {
  const instance = useSchedulerInstance('MoreButton')
  const partKey = React.useId()
  return usePart(instance, 'moreButton', { ...componentProps, partKey }, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SchedulerMoreButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SchedulerMoreButtonState {
  /** The day's events the app does not draw. */
  count: number
}

export interface SchedulerMoreButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SchedulerMoreButtonState> {
  /**
   * The day, a `DateString`.
   */
  date: string
  /**
   * The number of the day's events the app does not draw.
   */
  count: number
}

export namespace SchedulerMoreButton {
  export type State = SchedulerMoreButtonState
  export type Props = SchedulerMoreButtonProps
}
