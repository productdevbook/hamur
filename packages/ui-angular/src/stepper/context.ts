import { InjectionToken, inject } from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import type { StepperPattern } from '@hamur/ui-core'
import type { StepperItemRef } from '@hamur/ui-dom/stepper'

/** What the Root shares with the parts that read an input of it. */
export interface StepperRootContextValue {
  pattern: Signal<StepperPattern>
  getStepHref: Signal<((value: any) => string) | undefined>
  /** The List, when there is one: the Root checks the parts once it is bound. */
  list?: { bound: boolean }
}

export const STEPPER_ROOT = new InjectionToken<StepperRootContextValue>('BaseUiStepperRoot')

/** What an Item gives the parts inside it: the step's `{ value, disabled, optional }`. */
export interface StepperItemContextValue {
  item: Signal<StepperItemRef>
}

export const STEPPER_ITEM = new InjectionToken<StepperItemContextValue>('BaseUiStepperItem')

/** The contexts are filled by the Root's and the Item's hooks, which the parts below read. */
export const provideStepperRootContext: Provider = {
  provide: STEPPER_ROOT,
  useFactory: () => ({}) as StepperRootContextValue,
}
export const provideStepperItemContext: Provider = {
  provide: STEPPER_ITEM,
  useFactory: () => ({}) as StepperItemContextValue,
}

export function injectStepperItemContext(): StepperItemContextValue
export function injectStepperItemContext(optional: true): StepperItemContextValue | null
export function injectStepperItemContext(optional = false) {
  const context = inject(STEPPER_ITEM, { optional: true })
  if (context === null && !optional) {
    throw new Error(
      'Base UI: StepperItemContext is missing. Stepper.Trigger, Indicator, Title, Description ' +
        'and Separator must be placed within <Stepper.Item>.',
    )
  }
  return context
}
