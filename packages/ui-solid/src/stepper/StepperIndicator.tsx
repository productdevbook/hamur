import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { StepperItemState } from '@hamur/ui-core'
import { getStepperItemInfo } from '@hamur/ui-dom/stepper'
import type { PartProps } from '../internals/Element'
import { useDerived } from '../internals/derived'
import { useItemPart, useStepperItem } from './context'
import { useStepperInstance } from './StepperRoot'

/**
 * The step's marker, hidden from assistive technology. Shows the step's 1-based position unless
 * it has children.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperIndicator(props: StepperIndicatorProps): JSX.Element {
  const instance = useStepperInstance()
  const item = useStepperItem()!
  const position = useDerived(instance, (state, options) => {
    const { index } = getStepperItemInfo(state, options, item())
    return index >= 0 ? index + 1 : null
  })
  const own = merge(props, {
    get children() {
      return props.children ?? position()
    },
  })
  return useItemPart('indicator', own, 'span')
}

export interface StepperIndicatorState extends StepperItemState {}

export interface StepperIndicatorProps
  extends
    PartProps<StepperIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace StepperIndicator {
  export type State = StepperIndicatorState
  export type Props = StepperIndicatorProps
}
