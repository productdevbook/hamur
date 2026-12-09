import type {
  ChangeEventDetails,
  StepperActivationDirection,
  StepperChangeReason,
  StepperLabels,
  StepperOrientation,
  StepperPattern,
} from '@hamur/ui-core'
import type { StepperInitialFocus } from '@hamur/ui-dom'
import type { StepperActions } from '@hamur/ui-dom/stepper'
import {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperRoot,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
  StepperValue,
} from './parts'
import type { StepperItemState } from './parts'

export {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperRoot,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
  StepperValue,
}
export type {
  StepperItemState,
  StepperListState,
  StepperNextState,
  StepperPanelState,
  StepperPreviousState,
  StepperRootState,
  StepperValueState,
} from './parts'
export type { StepperValueValues } from './stepperParts'
export type {
  StepperActivationDirection,
  StepperInitialFocus,
  StepperLabels,
  StepperOrientation,
  StepperPattern,
}

/** The parts of an Item share its state. */
export type StepperTriggerState = StepperItemState
export type StepperIndicatorState = StepperItemState
export type StepperTitleState = StepperItemState
export type StepperDescriptionState = StepperItemState
export type StepperSeparatorState = StepperItemState

export type StepperRootActions = StepperActions
export type StepperRootChangeEventReason = StepperChangeReason
export type StepperRootChangeEventDetails = ChangeEventDetails<StepperRootChangeEventReason> & {
  activationDirection: StepperActivationDirection
}

/** `valueChange`: emitted before the current step changes; `details.cancel()` keeps the step. */
export interface StepperValueChangeEvent {
  value: any
  details: StepperRootChangeEventDetails
}
