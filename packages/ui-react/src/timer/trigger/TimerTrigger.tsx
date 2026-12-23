'use client'
import type { TimerAction } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { getChildrenText } from '../../utils/childrenText'
import { useTimerInstance } from '../root/TimerRoot'
import type { TimerRootState } from '../root/TimerRoot'

/**
 * A button that acts on the run: `toggle` starts, pauses, resumes or restarts by status, and its
 * name follows. While its action does not apply it is `aria-disabled` and keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerTrigger(componentProps: TimerTrigger.Props) {
  const text = getChildrenText(componentProps.children)
  return usePart(
    useTimerInstance(),
    'trigger',
    { ...componentProps, text } as UsePartProps,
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
  extends NativeButtonProps, BaseUIComponentProps<'button', TimerTriggerState> {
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
}

export namespace TimerTrigger {
  export type State = TimerTriggerState
  export type Props = TimerTriggerProps
}
