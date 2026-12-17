/**
 * Where the button moves the item.
 * @type {'previous' | 'next' | 'first' | 'last'}
 */
export const to = 'data-to'
/**
 * Present when the move does not apply: the item is at that end, the item or the sortable list is disabled, or `canMove` refuses every target in that direction.
 */
export const disabled = 'data-disabled'
/**
 * Present while a `valueChangeAction` run is pending or waiting.
 */
export const pending = 'data-pending'
