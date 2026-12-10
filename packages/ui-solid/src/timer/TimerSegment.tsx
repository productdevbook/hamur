import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TimerUnit } from '@hamur/ui-core'
import { getTimerSegmentText } from '@hamur/ui-dom/timer'
import type { PartProps } from '../internals/Element'
import { useDerived } from '../internals/derived'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTimerInstance } from './TimerRoot'
import type { TimerRootState } from './TimerRoot'

/**
 * One unit of the time, balanced from `largestUnit` and padded to two digits. Place it inside
 * the Value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerSegment(props: TimerSegmentProps): JSX.Element {
  const instance = useTimerInstance()
  const text = useDerived(instance, (state, options) =>
    getTimerSegmentText(state, options, props.unit),
  )
  const own = merge(props, {
    get children() {
      return props.children ?? text()
    },
  })
  return usePart(instance, 'segment', own as UsePartProps, 'span')
}

export interface TimerSegmentState extends TimerRootState {
  /**
   * The unit the segment shows.
   */
  unit: TimerUnit
}

export interface TimerSegmentProps
  extends
    PartProps<TimerSegmentState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The unit the segment shows.
   */
  unit: TimerUnit
}

export namespace TimerSegment {
  export type State = TimerSegmentState
  export type Props = TimerSegmentProps
}
