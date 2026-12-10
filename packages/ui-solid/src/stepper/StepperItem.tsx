import { createComponent, createMemo, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { StepperItemState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { StepperItemContext } from './context'
import { useStepperInstance } from './StepperRoot'

/**
 * A step of the process: its Trigger, Indicator, Title, Description and Separator, and in
 * `pattern="list"` its Panel too.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperItem(props: StepperItemProps): JSX.Element {
  const instance = useStepperInstance()
  const item = createMemo(() => ({
    value: props.value,
    disabled: props.disabled,
    optional: props.optional,
  }))
  const own = merge(props, { partKey: createUniqueId() })
  return createComponent(StepperItemContext, {
    value: item,
    get children() {
      return usePart(instance, 'item', own as UsePartProps, 'li')
    },
  })
}

export interface StepperItemProps
  extends
    PartProps<StepperItemState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children' | 'value'> {
  /**
   * The value of the step. The Root's `value` names the current step with it.
   */
  value: any
  /**
   * Whether the step cannot be activated. It keeps its place, number and count, and Next and
   * Previous skip it.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the step does not block reaching the steps after it.
   * @default false
   */
  optional?: boolean | undefined
  /**
   * Whether the step is completed, overriding the state the Root tracks.
   */
  completed?: boolean | undefined
  /**
   * Whether the step has errors: it shows the error state and, with `linear`, refuses a forward
   * move out of or past it.
   */
  invalid?: boolean | undefined
  /**
   * The step's name in announcements. Defaults to the Title's text, else the Trigger's.
   */
  label?: string | undefined
}

export namespace StepperItem {
  export type State = StepperItemState
  export type Props = StepperItemProps
}
