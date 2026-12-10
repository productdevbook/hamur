'use client'
import { getTimerSeparatorText } from '@hamur/ui-dom/timer'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTimerInstance } from '../root/TimerRoot'
import type { TimerRootState } from '../root/TimerRoot'

/**
 * The locale's time separator between Segments: ":" in English. Its children replace it.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerSeparator(componentProps: TimerSeparator.Props) {
  const instance = useTimerInstance()
  const children =
    componentProps.children ??
    getTimerSeparatorText(instance.state as never, instance.options as never)
  return usePart(instance, 'separator', { ...componentProps, children } as UsePartProps, 'span')
}

export interface TimerSeparatorState extends TimerRootState {}

export interface TimerSeparatorProps extends BaseUIComponentProps<'span', TimerSeparatorState> {}

export namespace TimerSeparator {
  export type State = TimerSeparatorState
  export type Props = TimerSeparatorProps
}
