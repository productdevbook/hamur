import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTimerInstance } from './TimerRoot'
import type { TimerRootState } from './TimerRoot'

/**
 * Names the Value: what the time measures.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerLabel(props: TimerLabelProps): JSX.Element {
  return usePart(useTimerInstance(), 'label', props as UsePartProps, 'span')
}

export interface TimerLabelState extends TimerRootState {}

export interface TimerLabelProps
  extends
    PartProps<TimerLabelState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace TimerLabel {
  export type State = TimerLabelState
  export type Props = TimerLabelProps
}
