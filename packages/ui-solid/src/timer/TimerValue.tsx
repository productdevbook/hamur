import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TimerTime } from '@hamur/ui-core'
import { getTimerValueText } from '@hamur/ui-dom/timer'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTimerInstance } from './TimerRoot'
import type { TimerRootState } from './TimerRoot'

/**
 * The time: a hidden long form for screen readers and the drawn text, or the Segments in its
 * children. Its name is the Label.
 * Renders a `<time>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerValue(props: TimerValueProps): JSX.Element {
  const instance = useTimerInstance()
  if (instance.options.outside) {
    return usePart(
      instance,
      'value',
      merge(props, {
        get children() {
          const { children } = props
          return typeof children === 'function' ? undefined : children
        },
      }) as UsePartProps,
      'time',
    )
  }
  const text = useSelect(instance, getTimerValueText)
  const spoken = usePart(
    instance,
    'valueSpoken',
    {
      get children() {
        return text().spoken
      },
    },
    'span',
  )
  const drawn = usePart(
    instance,
    'valueDrawn',
    {
      get children() {
        const { formatted, time } = text()
        const { children } = props
        return typeof children === 'function'
          ? (children as (formatted: string, time: TimerTime) => JSX.Element)(formatted, time)
          : (children ?? formatted)
      },
    },
    'span',
  )
  return usePart(
    instance,
    'value',
    merge(props, { children: [spoken, drawn] }) as UsePartProps,
    'time',
  )
}

export interface TimerValueState extends TimerRootState {}

export interface TimerValueProps
  extends
    Omit<PartProps<TimerValueState>, 'children'>,
    Omit<
      JSX.HTMLAttributes<HTMLElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Replaces the drawn text, never the spoken one: Segments, or a function of the drawn text and
   * the time.
   */
  children?: JSX.Element | ((formatted: string, time: TimerTime) => JSX.Element)
}

export namespace TimerValue {
  export type State = TimerValueState
  export type Props = TimerValueProps
}
