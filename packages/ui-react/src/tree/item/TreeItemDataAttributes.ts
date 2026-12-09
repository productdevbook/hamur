/**
 * Present when the item is open.
 */
export const expanded = 'data-expanded'
/**
 * Present when the item is selected (without `cascade`).
 */
export const selected = 'data-selected'
/**
 * Present when the item is checked (with `cascade`).
 */
export const checked = 'data-checked'
/**
 * Present when some of the item's descendants are checked, not all (with `cascade`).
 */
export const indeterminate = 'data-indeterminate'
/**
 * Present when the item is disabled.
 */
export const disabled = 'data-disabled'
/**
 * Present when the item is highlighted (holds focus, or the input's active descendant).
 */
export const highlighted = 'data-highlighted'
/**
 * Present when the item is the current one (`active`).
 */
export const active = 'data-active'
/**
 * Present while the item's children load.
 */
export const loading = 'data-loading'
/**
 * Present when the last load of the item's children failed.
 */
export const loadError = 'data-load-error'
/**
 * Present when the item has no children.
 */
export const leaf = 'data-leaf'
/**
 * The depth of the item, from 1 at the top level.
 * @type {number}
 */
export const level = 'data-level'
/**
 * Present when the item matches TreeSelect.Input's query.
 */
export const match = 'data-match'
/**
 * Present while the item is being moved.
 */
export const moving = 'data-moving'
/**
 * Where a dragged item would land: before, after or inside this one.
 * @type {'before' | 'after' | 'inside'}
 */
export const dropTarget = 'data-drop-target'
