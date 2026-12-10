import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useStepperInstance } from './StepperRoot'
import type { StepperRootState } from './StepperRoot'

/**
 * The list of steps: an ordered list, or the tablist in `pattern="tabs"`.
 * Renders an `<ol>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperList(props: StepperListProps): JSX.Element {
  return usePart(useStepperInstance(), 'list', props as UsePartProps, 'ol')
}

export interface StepperListState extends Pick<StepperRootState, 'orientation' | 'pattern'> {}

export interface StepperListProps
  extends
    PartProps<StepperListState>,
    Omit<JSX.OlHTMLAttributes<HTMLOListElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace StepperList {
  export type State = StepperListState
  export type Props = StepperListProps
}
