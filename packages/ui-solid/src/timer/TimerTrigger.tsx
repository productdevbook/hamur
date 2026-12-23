import type { JSX } from '@solidjs/web'
import type { TimerAction } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import { useTimerInstance } from './TimerRoot'
import type { TimerRootState } from './TimerRoot'

/**
 * A button that acts on the run: `toggle` starts, pauses, resumes or restarts by status, and its
 * name follows. While its action does not apply it is `aria-disabled` and keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerTrigger(props: TimerTriggerProps): JSX.Element {
  const instance = useTimerInstance()
  return usePart(
    instance,
    'trigger',
    withChildrenText(props, instance, 'trigger') as UsePartProps,
    'button',
  )
}

export interface TimerTriggerState extends TimerRootState {
  /**
   * The action the button performs.
   */
  action: TimerAction
}

export interface TimerTriggerProps
  extends
    PartProps<TimerTriggerState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * What the button does: `toggle` starts, pauses, resumes or restarts by status.
   */
  action: TimerAction
  /**
   * The milliseconds an `add` button adds. A negative amount changes nothing.
   * @default 60000
   */
  amount?: number | undefined
  /**
   * Whether the button stays focusable when disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace TimerTrigger {
  export type State = TimerTriggerState
  export type Props = TimerTriggerProps
}
