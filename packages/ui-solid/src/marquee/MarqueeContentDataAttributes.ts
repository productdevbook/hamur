/**
 * Indicates the motion axis.
 * @type {'horizontal' | 'vertical'}
 */
export const orientation = 'data-orientation'
/**
 * Present while the motion is on.
 */
export const playing = 'data-playing'
/**
 * Present while the motion is on but held by hover or a touch press.
 */
export const paused = 'data-paused'
/**
 * Present when the content moves toward the inline end (or the block end).
 */
export const reverse = 'data-reverse'
/**
 * Present while the content does not fit in the Viewport.
 */
export const overflowing = 'data-overflowing'
/**
 * Present once a finite `loopCount` has run.
 */
export const completed = 'data-completed'
/**
 * Present while the user asks for reduced motion.
 */
export const reducedMotion = 'data-reduced-motion'
/**
 * The position of the Content: 0 for the original, 1 to n for the copies.
 * @type {number}
 */
export const index = 'data-index'
/**
 * Present on each copy of the content.
 */
export const copy = 'data-copy'
