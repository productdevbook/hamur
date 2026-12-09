/**
 * Present when the tour is open.
 */
export const open = 'data-open'
/**
 * Present when the tour is closed.
 */
export const closed = 'data-closed'
/**
 * Present when the target is hidden.
 */
export const anchorHidden = 'data-anchor-hidden'
/**
 * Indicates which side of the target the popup is positioned on. Absent on a centered step.
 * @type {'top' | 'bottom' | 'left' | 'right' | 'inline-end' | 'inline-start'}
 */
export const side = 'data-side'
/**
 * Indicates how the popup is aligned relative to the specified side. Absent on a centered step.
 * @type {'start' | 'center' | 'end'}
 */
export const align = 'data-align'
/**
 * Present when the shown step is centered.
 */
export const centered = 'data-centered'
/**
 * Present when the last move came from scroll, resize or layout rather than a step change.
 */
export const instant = 'data-instant'
