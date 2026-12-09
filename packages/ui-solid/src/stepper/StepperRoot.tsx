import { createComponent, createEffect, createRenderEffect, onSettled, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  StepperActivationDirection,
  StepperChangeReason,
  StepperLabels,
  StepperOrientation,
  StepperPattern,
} from '@hamur/ui-core'
import { stepperPrimitive, stepperTags } from '@hamur/ui-dom/stepper'
import type { StepperApi } from '@hamur/ui-dom/stepper'
import type { RovingFocusRootApi } from '@hamur/ui-dom/roving-focus'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { useFormContext } from '../internals/field'
import { createParts, useRootInstance, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const REGISTERS = ['attachItem', 'attachTitle', 'attachDescription', 'attachTrigger', 'attachPanel']
const selectVersion = (state: { version: number }) => state.version
const selectValue = (state: { value: unknown }) => state.value

/** The direction, and the status region after the Root; the fallback, focus and checks run after every commit. */
const stepperRoot: RootCapability = (instance, options, props) => {
  const direction = useDirection()
  const write = () =>
    untrack(() => (instance.api as unknown as RovingFocusRootApi).setRtl(direction() === 'rtl'))
  if (!isServer) write()
  // The server makes the effect too: the hydration ids count the owners.
  createRenderEffect(
    direction,
    () => {
      if (!isServer) write()
    },
    { defer: true },
  )
  const version = useSelect(instance, selectVersion)
  const value = useSelect(instance, selectValue)
  // Each unregistration notifies every part still there: those of one tick go together, so an
  // unmounting tree does not evaluate its parts once per part (decision 186, BN-584).
  if (!isServer) {
    const api = instance.api as unknown as Record<string, (...args: unknown[]) => () => void>
    let queue: (() => void)[] = []
    for (const name of REGISTERS) {
      const attach = api[name]
      api[name] = (...args) => {
        const release = attach(...args)
        return () => {
          if (!queue.length) {
            queueMicrotask(() => {
              const releases = queue
              queue = []
              instance.batch(() => releases.forEach((run) => run()))
            })
          }
          queue.push(release)
        }
      }
    }
  }
  const commit = () => untrack(() => (instance.api as unknown as StepperApi).sync())
  return {
    props,
    after: () => {
      onSettled(commit)
      createEffect(
        () => [options.pattern, options.getStepHref, options.value, version(), value()],
        commit,
        { defer: true },
      )
      return createComponent(stepperParts.Status, {})
    },
  }
}

export const stepperParts = createParts(stepperPrimitive, stepperTags, stepperRoot, () => {
  const form = useFormContext()
  return () => ({ formRef: form.formRef })
})

/** The Root's instance; a part outside a Root throws. */
export const useStepperInstance = () => useRootInstance(stepperPrimitive, 'Stepper')

/**
 * Groups all parts of the stepper: the steps of a process, their panels and the Previous and
 * Next buttons. Renders a `<div>` element, followed by the status region.
 *
 * Documentation: [Base UI Stepper](https://base-ui.com/react/components/stepper)
 */
export function StepperRoot(props: StepperRootProps): JSX.Element {
  return createComponent(stepperParts.Root, props as never)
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

export type StepperRootChangeEventDetails = CoreChangeEventDetails<StepperRootChangeEventReason> & {
  activationDirection: StepperActivationDirection
}

export interface StepperRootProps
  extends
    PartProps<StepperRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'onChange'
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
  actionsRef?: { current: StepperRootActions | null } | undefined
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
