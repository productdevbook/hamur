import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TimerUnit, TimerUnitDisplay } from '@hamur/ui-core'
import { getTimerSegmentLabelText } from '@hamur/ui-dom/timer'
import type { PartProps } from '../internals/Element'
import { useDerived } from '../internals/derived'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTimerInstance } from './TimerRoot'
import type { TimerRootState } from './TimerRoot'

/**
 * The word of a unit for its value in the locale: "minute" or "minutes". Its children replace it.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Timer](https://base-ui.com/react/components/timer)
 */
export function TimerSegmentLabel(props: TimerSegmentLabelProps): JSX.Element {
  const instance = useTimerInstance()
  const text = useDerived(instance, (state, options) =>
    getTimerSegmentLabelText(state, options, props.unit, props.unitDisplay),
  )
  const own = merge(props, {
    get children() {
      return props.children ?? text()
    },
  })
  return usePart(instance, 'segmentLabel', own as UsePartProps, 'span')
}

export interface TimerSegmentLabelState extends TimerRootState {
  /**
   * The unit the label names.
   */
  unit: TimerUnit
}

export interface TimerSegmentLabelProps
  extends
    PartProps<TimerSegmentLabelState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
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
