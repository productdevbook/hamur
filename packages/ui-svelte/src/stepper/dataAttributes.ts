export const StepperRootDataAttributes = {
  orientation: 'data-orientation',
  pattern: 'data-pattern',
  linear: 'data-linear',
  disabled: 'data-disabled',
} as const

export const StepperItemDataAttributes = {
  index: 'data-index',
  current: 'data-current',
  completed: 'data-completed',
  invalid: 'data-invalid',
  optional: 'data-optional',
  disabled: 'data-disabled',
  unreachable: 'data-unreachable',
  orientation: 'data-orientation',
} as const

export const StepperPanelDataAttributes = {
  index: 'data-index',
  hidden: 'data-hidden',
  current: 'data-current',
  completed: 'data-completed',
  invalid: 'data-invalid',
  orientation: 'data-orientation',
  activationDirection: 'data-activation-direction',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
} as const
