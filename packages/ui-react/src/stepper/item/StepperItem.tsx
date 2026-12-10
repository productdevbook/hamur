'use client'
import * as React from 'react'
import type { StepperItemState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useStepperInstance } from '../root/StepperRoot'
import { StepperItemContext } from './StepperItemContext'

/**
 * A step of the process: its Trigger, Indicator, Title, Description and Separator, and in
 * `pattern="list"` its Panel too.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperItem(componentProps: StepperItem.Props) {
  const instance = useStepperInstance()
  const { value, disabled, optional } = componentProps
  const item = React.useMemo(() => ({ value, disabled, optional }), [value, disabled, optional])
  const element = usePart(
    instance,
    'item',
    { ...componentProps, partKey: React.useId() } as UsePartProps,
    'li',
  )
  return <StepperItemContext.Provider value={item}>{element}</StepperItemContext.Provider>
}

export interface StepperItemProps extends BaseUIComponentProps<'li', StepperItemState> {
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
