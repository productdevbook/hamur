import { CommonPopupDataAttributes } from '../../utils/popups/popupStateMapping'

/**
 * Present when the floating panel is open.
 */
export const open = CommonPopupDataAttributes.open
/**
 * Present when the floating panel is closed.
 */
export const closed = CommonPopupDataAttributes.closed
/**
 * Present when the floating panel begins animating in.
 */
export const startingStyle = CommonPopupDataAttributes.startingStyle
/**
 * Present when the floating panel is animating out.
 */
export const endingStyle = CommonPopupDataAttributes.endingStyle
/**
 * Present when the floating panel is nested within a dialog.
 */
export const nested = 'data-nested'
/**
 * Present when the floating panel has open dialogs nested within it.
 */
export const nestedDialogOpen = 'data-nested-dialog-open'
/**
 * Present while the panel is being dragged.
 */
export const dragging = 'data-dragging'
/**
 * Present while the panel is being resized.
 */
export const resizing = 'data-resizing'
/**
 * Present while the panel is maximized.
 */
export const maximized = 'data-maximized'
/**
 * Present while the panel is minimized.
 */
export const minimized = 'data-minimized'
/**
 * Present when the panel is in front of every other open panel in the document.
 */
export const topmost = 'data-topmost'
