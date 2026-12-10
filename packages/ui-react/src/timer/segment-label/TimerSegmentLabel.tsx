'use client'
import type { TimerUnit, TimerUnitDisplay } from '@hamur/ui-core'
import { getTimerSegmentLabelText } from '@hamur/ui-dom/timer'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTimerInstance } from '../root/TimerRoot'
import type { TimerRootState } from '../root/TimerRoot'

/**
 * The word of a unit for its value in the locale: "minute" or "minutes". Its children replace it.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerSegmentLabel(componentProps: TimerSegmentLabel.Props) {
  const instance = useTimerInstance()
  const children =
    componentProps.children ??
    getTimerSegmentLabelText(
      instance.state as never,
      instance.options as never,
      componentProps.unit,
      componentProps.unitDisplay,
    )
  return usePart(instance, 'segmentLabel', { ...componentProps, children } as UsePartProps, 'span')
}

export interface TimerSegmentLabelState extends TimerRootState {
  /**
   * The unit the label names.
   */
  unit: TimerUnit
}

export interface TimerSegmentLabelProps extends BaseUIComponentProps<
  'span',
  TimerSegmentLabelState
> {
  /**
   * The unit the label names.
   */
  unit: TimerUnit
  /**
   * The length of the word: "minutes", "min" or "m".
   * @default 'long'
   */
  unitDisplay?: TimerUnitDisplay | undefined
}

export namespace TimerSegmentLabel {
  export type State = TimerSegmentLabelState
  export type Props = TimerSegmentLabelProps
}
