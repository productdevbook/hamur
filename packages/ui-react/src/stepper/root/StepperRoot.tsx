'use client'
import * as React from 'react'
import type {
  StepperActivationDirection,
  StepperChangeReason,
  StepperLabels,
  StepperOrientation,
  StepperPattern,
} from '@hamur/ui-core'
import { stepperPrimitive, stepperTags } from '@hamur/ui-dom/stepper'
import type { StepperApi } from '@hamur/ui-dom/stepper'
import type { RovingFocusRootApi } from '@hamur/ui-dom/roving-focus'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import {
  createParts,
  holdWrites,
  instanceContext,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'

const selectVersion = (state: { version: number }) => state.version
const selectValue = (state: { value: unknown }) => state.value

/** The direction, and the status region after the Root; the fallback, focus and checks run after every commit. */
const stepperRoot: RootCapability = (instance, _options, props) => {
  const rtl = useDirection() === 'rtl'
  holdWrites(instance, () => (instance.api as unknown as RovingFocusRootApi).setRtl(rtl))
  const version = useSelect(instance, selectVersion)
  const value = useSelect(instance, selectValue)
  return {
    props,
    after: <stepperParts.Status />,
    commit: () => (instance.api as unknown as StepperApi).sync(),
    deps: [props, version, value],
  }
}

export const stepperParts = createParts(stepperPrimitive, stepperTags, stepperRoot)

const RootContext = instanceContext(stepperPrimitive)

/** The Root's instance; a part outside a Root throws. */
export const useStepperInstance = () => useRootInstance(RootContext, 'Stepper')

/**
 * Groups all parts of the stepper: the steps of a process, their panels and the Previous and
 * Next buttons. Renders a `<div>` element, followed by the status region.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperRoot(componentProps: StepperRoot.Props) {
  const { formRef } = useFormContext()
  return <stepperParts.Root {...(componentProps as object)} formRef={formRef} />
}

export interface StepperRootState {
  /**
   * The orientation of the step list.
   */
  orientation: StepperOrientation
  /**
   * The pattern of the stepper: a list of steps, or a tablist.
   */
  pattern: StepperPattern
  /**
   * Whether a forward move validates the current step.
   */
  linear: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface StepperRootActions {
  /** Moves to the next enabled step as Next does; returns whether the step changed. */
  next(): boolean
  /** Moves to the previous enabled step as Previous does; returns whether the step changed. */
  previous(): boolean
  /** Validates the current step without moving; returns whether it is valid. */
  validate(): boolean
}

export type StepperRootChangeEventReason = StepperChangeReason

export type StepperRootChangeEventDetails =
  BaseUIChangeEventDetails<StepperRootChangeEventReason> & {
    activationDirection: StepperActivationDirection
  }

export interface StepperRootProps extends Omit<
  BaseUIComponentProps<'div', StepperRootState>,
  'defaultValue'
> {
  /**
   * The value of the current step. Use when controlled.
   */
  value?: any
  /**
   * The value of the step that is current when the stepper is first rendered.
   * Use when uncontrolled.
   * @default 0
   */
  defaultValue?: any
  /**
   * Event handler called before the current step changes. `eventDetails.cancel()` keeps the
   * step.
   */
  onValueChange?: ((value: any, eventDetails: StepperRootChangeEventDetails) => void) | undefined
  /**
   * The pattern of the stepper. `'list'`: a list of steps with `aria-current="step"`, each in the
   * Tab sequence. `'tabs'`: a tablist with one tab stop and arrow keys.
   * @default 'list'
   */
  pattern?: StepperPattern | undefined
  /**
   * Whether a forward move validates the current step and is refused while it is invalid, and a
   * later step can be reached only past completed, optional or disabled steps.
   * @default true
   */
  linear?: boolean | undefined
  /**
   * The orientation of the step list.
   * @default 'horizontal'
   */
  orientation?: StepperOrientation | undefined
  /**
   * `'tabs'` only: whether the arrow keys wrap at the ends of the list.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * `'list'` only: the `href` of each step. The Triggers render links.
   */
  getStepHref?: ((value: any) => string) | undefined
  /**
   * A ref to move and validate from the app.
   */
  actionsRef?: React.RefObject<StepperRootActions | null> | undefined
  /**
   * The texts of the status region, the `Value` part and the state of each Title.
   * `{index}`, `{count}` and `{title}` are replaced; an empty text is not announced.
   */
  labels?: Partial<StepperLabels> | undefined
}

export namespace StepperRoot {
  export type State = StepperRootState
  export type Props = StepperRootProps
  export type Actions = StepperRootActions
  export type ChangeEventReason = StepperRootChangeEventReason
  export type ChangeEventDetails = StepperRootChangeEventDetails
}
