/**
 * Indicates the layout direction of the segments.
 * @type {'horizontal' | 'vertical'}
 */
export const orientation = 'data-orientation'
/**
 * Indicates the direction of the last move (based on the previously checked segment).
 * @type {'left' | 'right' | 'up' | 'down' | 'none'}
 */
export const activationDirection = 'data-activation-direction'
/**
 * Present from a re-measure that is not a change of value (a resize) until the next animation
 * frame, so a transition can be turned off while it is present.
 */
export const resizing = 'data-resizing'
/**
 * Present while a `valueChangeAction` run is pending or waiting.
 */
export const pending = 'data-pending'
