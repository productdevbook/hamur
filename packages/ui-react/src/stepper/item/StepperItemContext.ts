'use client'
import * as React from 'react'
import type { StepperItemRef } from '@hamur/ui-dom/stepper'

/** The Item's props its parts give the primitive, so they render its step's state. */
export const StepperItemContext = React.createContext<StepperItemRef | undefined>(undefined)

export function useStepperItemContext(optional: true): StepperItemRef | undefined
export function useStepperItemContext(optional?: false): StepperItemRef
export function useStepperItemContext(optional = false) {
  const context = React.useContext(StepperItemContext)
  if (context === undefined && !optional) {
    throw new Error(
      'Base UI: StepperItemContext is missing. Stepper.Trigger, Indicator, Title, Description ' +
        'and Separator must be placed within <Stepper.Item>.',
    )
  }
  return context
}
