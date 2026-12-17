/**
 * Present when the rating's value is in this star.
 */
export const checked = 'data-checked'
/**
 * Present when the rating's value is not in this star.
 */
export const unchecked = 'data-unchecked'
/**
 * How much of the star the shown value (the preview, else the value) fills.
 * @type {'full' | 'partial' | 'empty'}
 */
export const fill = 'data-fill'
/**
 * Present when the star cannot be chosen: it or the rating is disabled, or it is below `min`.
 */
export const disabled = 'data-disabled'
/**
 * Present when the rating is read-only.
 */
export const readonly = 'data-readonly'
/**
 * Present when the rating is required.
 */
export const required = 'data-required'
/**
 * Present when the rating is in a valid state (when wrapped in Field.Root).
 */
export const valid = 'data-valid'
/**
 * Present when the rating is in an invalid state (when wrapped in Field.Root).
 */
export const invalid = 'data-invalid'
/**
 * Present when the rating has been touched (when wrapped in Field.Root).
 */
export const touched = 'data-touched'
/**
 * Present when the rating's value has changed (when wrapped in Field.Root).
 */
export const dirty = 'data-dirty'
/**
 * Present when the rating has a value (when wrapped in Field.Root).
 */
export const filled = 'data-filled'
/**
 * Present when a star is focused (when wrapped in Field.Root).
 */
export const focused = 'data-focused'
/**
 * Present while a hover preview is shown.
 */
export const previewing = 'data-previewing'
/**
 * Present while a `valueChangeAction` run is pending or waiting.
 */
export const pending = 'data-pending'
