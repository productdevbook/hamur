'use client'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useStepperInstance } from '../root/StepperRoot'
import type { StepperRootState } from '../root/StepperRoot'

/**
 * The list of steps: an ordered list, or the tablist in `pattern="tabs"`.
 * Renders an `<ol>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperList(componentProps: StepperList.Props) {
  return usePart(useStepperInstance(), 'list', componentProps as UsePartProps, 'ol')
}

export interface StepperListState extends Pick<StepperRootState, 'orientation' | 'pattern'> {}

export interface StepperListProps extends BaseUIComponentProps<'ol', StepperListState> {}

export namespace StepperList {
  export type State = StepperListState
  export type Props = StepperListProps
}
