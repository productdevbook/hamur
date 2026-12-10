import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getTimerSeparatorText } from '@hamur/ui-dom/timer'
import type { PartProps } from '../internals/Element'
import { useDerived } from '../internals/derived'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTimerInstance } from './TimerRoot'
import type { TimerRootState } from './TimerRoot'

/**
 * The locale's time separator between Segments: ":" in English. Its children replace it.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerSeparator(props: TimerSeparatorProps): JSX.Element {
  const instance = useTimerInstance()
  const text = useDerived(instance, getTimerSeparatorText)
  const own = merge(props, {
    get children() {
      return props.children ?? text()
    },
  })
  return usePart(instance, 'separator', own as UsePartProps, 'span')
}

export interface TimerSeparatorState extends TimerRootState {}

export interface TimerSeparatorProps
  extends
    PartProps<TimerSeparatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TimerSeparator {
  export type State = TimerSeparatorState
  export type Props = TimerSeparatorProps
}
