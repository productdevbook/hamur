import { TransitionStatusDataAttributes } from '../../internals/stateAttributesMapping'

/**
 * The 0-based position of the panel's step.
 */
export const index = 'data-index'
/**
 * Present when the panel is hidden.
 */
export const hidden = 'data-hidden'
/**
 * Present when the panel's step is the current one.
 */
export const current = 'data-current'
/**
 * Present when the panel's step is completed.
 */
export const completed = 'data-completed'
/**
 * Present when the panel's step has errors.
 */
export const invalid = 'data-invalid'
/**
 * Indicates the orientation of the stepper.
 * @type {'horizontal' | 'vertical'}
 */
export const orientation = 'data-orientation'
/**
 * Indicates the direction of the last step change.
 * @type {'forward' | 'backward' | 'none'}
 */
export const activationDirection = 'data-activation-direction'
/**
 * Present when the panel begins animating in.
 */
export const startingStyle = TransitionStatusDataAttributes.startingStyle
/**
 * Present when the panel is animating out.
 */
export const endingStyle = TransitionStatusDataAttributes.endingStyle
