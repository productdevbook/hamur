import { CommonPopupDataAttributes } from '../../utils/popups/popupStateMapping'

/**
 * Present when the tour is open.
 */
export const open = CommonPopupDataAttributes.open
/**
 * Present when the tour is closed.
 */
export const closed = CommonPopupDataAttributes.closed
/**
 * Present when the popup begins animating in.
 */
export const startingStyle = CommonPopupDataAttributes.startingStyle
/**
 * Present when the popup is animating out.
 */
export const endingStyle = CommonPopupDataAttributes.endingStyle
/**
 * Indicates which side of the target the popup is positioned on. Absent on a centered step.
 * @type {'top' | 'bottom' | 'left' | 'right' | 'inline-end' | 'inline-start'}
 */
export const side = CommonPopupDataAttributes.side
/**
 * Indicates how the popup is aligned relative to the specified side. Absent on a centered step.
 * @type {'start' | 'center' | 'end'}
 */
export const align = CommonPopupDataAttributes.align
/**
 * Present if animations should be instant.
 * @type {'click' | 'dismiss' | 'focus' | 'trigger-change'}
 */
export const instant = 'data-instant'
/**
 * Present on the first step.
 */
export const first = 'data-first'
/**
 * Present on the last step.
 */
export const last = 'data-last'
/**
 * Present when the shown step is centered.
 */
export const centered = 'data-centered'
/**
 * The direction of the last step change. Absent on open.
 * @type {'next' | 'previous'}
 */
export const direction = 'data-direction'
/**
 * Present while the next step's target is being waited for.
 */
export const resolving = 'data-resolving'
