import { TransitionStatusDataAttributes } from '../internals/stateAttributesMapping'

/**
 * Present while `present` is true.
 */
export const open = 'data-open'
/**
 * Present while `present` is false: during the exit and while `keepMounted` keeps it hidden.
 */
export const closed = 'data-closed'
/**
 * Present when the element begins animating in.
 */
export const startingStyle = TransitionStatusDataAttributes.startingStyle
/**
 * Present while the element is animating out.
 */
export const endingStyle = TransitionStatusDataAttributes.endingStyle
