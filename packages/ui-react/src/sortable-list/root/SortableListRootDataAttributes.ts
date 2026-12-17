/**
 * The layout the items are ordered in.
 * @type {'vertical' | 'horizontal' | 'grid'}
 */
export const orientation = 'data-orientation'
/**
 * Present when the sortable list is disabled.
 */
export const disabled = 'data-disabled'
/**
 * Present when the sortable list does not allow changing the order.
 */
export const readOnly = 'data-readonly'
/**
 * Present when the list has no items.
 */
export const empty = 'data-empty'
/**
 * Present while an item is grabbed or dragged past the drag threshold.
 */
export const sorting = 'data-sorting'
/**
 * Present when the sortable list is in a valid state (when wrapped in Field.Root).
 */
export const valid = 'data-valid'
/**
 * Present when the sortable list is in an invalid state (when wrapped in Field.Root).
 */
export const invalid = 'data-invalid'
/**
 * Present when the sortable list has been touched (when wrapped in Field.Root).
 */
export const touched = 'data-touched'
/**
 * Present when the sortable list's order has changed (when wrapped in Field.Root).
 */
export const dirty = 'data-dirty'
/**
 * Present when the list has items (when wrapped in Field.Root).
 */
export const filled = 'data-filled'
/**
 * Present when an element inside the sortable list is focused (when wrapped in Field.Root).
 */
export const focused = 'data-focused'
/**
 * Present while a `valueChangeAction` run is pending or waiting.
 */
export const pending = 'data-pending'
