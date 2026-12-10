import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getStepperValueValues } from '@hamur/ui-dom/stepper'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useStepperInstance } from './StepperRoot'

/**
 * The current step's position as text: "Step 2 of 4". Plain text, not a live region.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperValue(props: StepperValueProps): JSX.Element {
  const instance = useStepperInstance()
  const current = useSelect(instance, getStepperValueValues)
  const own = merge(props, {
    get children() {
      const { values, text } = current()
      const { children } = props
      return typeof children === 'function' ? children(values) : (children ?? text)
    },
  })
  return usePart(instance, 'value', own as UsePartProps, 'span')
}

export interface StepperValueValues {
  /** The current step's 1-based position. */
  index: number
  /** The number of steps. */
  count: number
  /** The current step's value. */
  value: any
  /** The current step's title. */
  title: string
}

export interface StepperValueState {}

export interface StepperValueProps
  extends
    Omit<PartProps<StepperValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The text, or a function of the current step's position, the number of steps, its value and
   * its title.
   */
  children?: JSX.Element | ((values: StepperValueValues) => JSX.Element) | undefined
}

export namespace StepperValue {
  export type State = StepperValueState
  export type Props = StepperValueProps
  export type Values = StepperValueValues
}
