'use client'
import * as React from 'react'
import type { StepperItemState } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useStepperInstance } from '../root/StepperRoot'
import { useStepperItemContext } from '../item/StepperItemContext'

/**
 * Activates its step and is named by the step's Title: a button, a tab in `pattern="tabs"`, or a
 * link when the Root has `getStepHref`.
 * Renders a `<button>` element, or an `<a>` element with `getStepHref`.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperTrigger(componentProps: StepperTrigger.Props) {
  const instance = useStepperInstance()
  const item = useStepperItemContext(true)
  const generated = useBaseUiId(componentProps.id)
  const id = item ? generated : componentProps.id
  const { pattern, getStepHref } = instance.options as {
    pattern: string
    getStepHref?: ((value: any) => string) | undefined
  }
  const link = item !== undefined && pattern === 'list' && getStepHref !== undefined
  return usePart(
    instance,
    link ? 'link' : 'trigger',
    { ...componentProps, item, id, partKey: React.useId() } as UsePartProps,
    link ? 'a' : 'button',
  )
}

export interface StepperTriggerState extends StepperItemState {}

export interface StepperTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', StepperTriggerState> {
  /**
   * Whether the Trigger stays focusable while its step is disabled or cannot be reached, with
   * `aria-disabled`. When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace StepperTrigger {
  export type State = StepperTriggerState
  export type Props = StepperTriggerProps
}
