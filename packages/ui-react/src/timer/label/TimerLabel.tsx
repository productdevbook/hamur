'use client'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTimerInstance } from '../root/TimerRoot'
import type { TimerRootState } from '../root/TimerRoot'

/**
 * Names the Value: what the time measures.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerLabel(componentProps: TimerLabel.Props) {
  return usePart(useTimerInstance(), 'label', componentProps as UsePartProps, 'span')
}

export interface TimerLabelState extends TimerRootState {}

export interface TimerLabelProps extends BaseUIComponentProps<'span', TimerLabelState> {}

export namespace TimerLabel {
  export type State = TimerLabelState
  export type Props = TimerLabelProps
}
