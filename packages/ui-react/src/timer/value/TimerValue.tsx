'use client'
import * as React from 'react'
import { getTimerValueText } from '@hamur/ui-dom/timer'
import type { TimerTime } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { timerParts, useTimerInstance } from '../root/TimerRoot'
import type { TimerRootState } from '../root/TimerRoot'

/**
 * The time: a hidden long form for screen readers and the drawn text, or the Segments in its
 * children. Its name is the Label.
 * Renders a `<time>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerValue(componentProps: TimerValue.Props) {
  const instance = useTimerInstance()
  const { children } = componentProps
  let content: React.ReactNode
  if (instance.options.outside) {
    content = typeof children === 'function' ? undefined : children
  } else {
    const text = getTimerValueText(instance.state as never, instance.options as never)
    content = (
      <React.Fragment>
        <timerParts.ValueSpoken>{text.spoken}</timerParts.ValueSpoken>
        <timerParts.ValueDrawn>
          {typeof children === 'function'
            ? children(text.formatted, text.time)
            : (children ?? text.formatted)}
        </timerParts.ValueDrawn>
      </React.Fragment>
    )
  }
  return usePart(
    instance,
    'value',
    { ...componentProps, children: content } as UsePartProps,
    'time',
  )
}

export interface TimerValueState extends TimerRootState {}

export interface TimerValueProps extends Omit<
  BaseUIComponentProps<'time', TimerValueState>,
  'children'
> {
  /**
   * Replaces the drawn text, never the spoken one: Segments, or a function of the drawn text and
   * the time.
   */
  children?: React.ReactNode | ((formatted: string, time: TimerTime) => React.ReactNode)
}

export namespace TimerValue {
  export type State = TimerValueState
  export type Props = TimerValueProps
}
