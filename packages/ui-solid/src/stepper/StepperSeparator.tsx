import type { JSX } from '@solidjs/web'
import type { StepperItemState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useItemPart } from './context'

/**
 * The line between steps, hidden from assistive technology and styled by its step's state.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperSeparator(props: StepperSeparatorProps): JSX.Element {
  return useItemPart('separator', props, 'div')
}

export interface StepperSeparatorState extends StepperItemState {}

export interface StepperSeparatorProps
  extends
    PartProps<StepperSeparatorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace StepperSeparator {
  export type State = StepperSeparatorState
  export type Props = StepperSeparatorProps
}
