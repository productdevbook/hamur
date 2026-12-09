'use client'
import type { TimerUnit } from '@hamur/ui-core'
import { getTimerSegmentText } from '@hamur/ui-dom/timer'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTimerInstance } from '../root/TimerRoot'
import type { TimerRootState } from '../root/TimerRoot'

/**
 * One unit of the time, balanced from `largestUnit` and padded to two digits. Place it inside
 * the Value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerSegment(componentProps: TimerSegment.Props) {
  const instance = useTimerInstance()
  const children =
    componentProps.children ??
    getTimerSegmentText(instance.state as never, instance.options as never, componentProps.unit)
  return usePart(instance, 'segment', { ...componentProps, children } as UsePartProps, 'span')
}

export interface TimerSegmentState extends TimerRootState {
  /**
   * The unit the segment shows.
   */
  unit: TimerUnit
}

export interface TimerSegmentProps extends BaseUIComponentProps<'span', TimerSegmentState> {
  /**
   * The unit the segment shows.
   */
  unit: TimerUnit
}

export namespace TimerSegment {
  export type State = TimerSegmentState
  export type Props = TimerSegmentProps
}
