import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { StepperItemState } from '@hamur/ui-core'
import { getStepperTitleStateText } from '@hamur/ui-dom/stepper'
import type { PartProps } from '../internals/Element'
import { followedBy } from '../internals/children'
import { useDerived } from '../internals/derived'
import { useItemPart, useStepperItem } from './context'
import { stepperParts, useStepperInstance } from './StepperRoot'

/**
 * The step's name: it names the Trigger and the Panel, and ends with a visually hidden text of
 * the step's state (completed, error, optional).
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperTitle(props: StepperTitleProps): JSX.Element {
  const instance = useStepperInstance()
  const item = useStepperItem()!
  const stateKey = createUniqueId()
  const stateText = useDerived(instance, (state, options) =>
    getStepperTitleStateText(state, options, item()),
  )
  const own = merge(props, {
    get children() {
      const text = stateText()
      return followedBy(
        props.children,
        text
          ? createComponent(stepperParts.TitleState, { partKey: stateKey, children: text })
          : null,
      )
    },
  })
  return useItemPart('title', own, 'span', { id: true })
}

export interface StepperTitleState extends StepperItemState {}

export interface StepperTitleProps
  extends
    PartProps<StepperTitleState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace StepperTitle {
  export type State = StepperTitleState
  export type Props = StepperTitleProps
}
