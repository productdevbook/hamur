/**
 * Present while the timer has not started.
 */
export const idle = 'data-idle'
/**
 * Present while the timer runs.
 */
export const running = 'data-running'
/**
 * Present while the timer is paused.
 */
export const paused = 'data-paused'
/**
 * Present once the time has reached its end.
 */
export const completed = 'data-completed'
/**
 * Present while the time is past its end with `overtime`.
 */
export const overtime = 'data-overtime'
/**
 * Present when the component is disabled.
 */
export const disabled = 'data-disabled'
/**
 * Present while a `target` countdown waits for mount to draw its time.
 */
export const pending = 'data-pending'
/**
 * The unit the part shows.
 * @type {'weeks' | 'days' | 'hours' | 'minutes' | 'seconds' | 'milliseconds'}
 */
export const unit = 'data-unit'
