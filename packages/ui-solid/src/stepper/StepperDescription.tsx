import type { JSX } from '@solidjs/web'
import type { StepperItemState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useItemPart } from './context'

/**
 * A description of the step, which describes its Trigger.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperDescription(props: StepperDescriptionProps): JSX.Element {
  return useItemPart('description', props, 'span', { id: true })
}

export interface StepperDescriptionState extends StepperItemState {}

export interface StepperDescriptionProps
  extends
    PartProps<StepperDescriptionState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace StepperDescription {
  export type State = StepperDescriptionState
  export type Props = StepperDescriptionProps
}
