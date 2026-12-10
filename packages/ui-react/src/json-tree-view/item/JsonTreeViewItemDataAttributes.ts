/**
 * The type of the item's value.
 * @type {'object' | 'array' | 'string' | 'number' | 'boolean' | 'null' | 'undefined' | 'bigint' | 'date' | 'range' | 'circular'}
 */
export const type = 'data-type'
/**
 * Present when the item is open.
 */
export const expanded = 'data-expanded'
/**
 * Present when the item is highlighted (holds focus).
 */
export const highlighted = 'data-highlighted'
/**
 * Present when the item has no members.
 */
export const leaf = 'data-leaf'
/**
 * The depth of the item, from 1 at the top level.
 * @type {number}
 */
export const level = 'data-level'
/**
 * Present when the item matches the query, not when it is shown only as an ancestor of a match.
 */
export const match = 'data-match'
