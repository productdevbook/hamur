// The data attributes and CSS variables of the toast parts, as upstream exports them.

export const ToastViewportCssVariables = {
  /** The height of the frontmost toast. */
  frontmostHeight: '--toast-frontmost-height',
} as const

export const ToastViewportDataAttributes = {
  /** Present when the toasts are expanded in the viewport. */
  expanded: 'data-expanded',
} as const

export const ToastRootCssVariables = {
  /** Indicates the index of the toast in the list. */
  index: '--toast-index',
  /** Indicates the vertical offset of the toast in the list. */
  offsetY: '--toast-offset-y',
  /** Indicates the height of the toast. */
  height: '--toast-height',
  /** Indicates the horizontal swipe movement of the toast. */
  swipeMovementX: '--toast-swipe-movement-x',
  /** Indicates the vertical swipe movement of the toast. */
  swipeMovementY: '--toast-swipe-movement-y',
} as const

export const ToastRootDataAttributes = {
  /** Present when the toasts are expanded in the viewport. */
  expanded: 'data-expanded',
  /** Present when the toast was limited because the toast limit was exceeded. */
  limited: 'data-limited',
  /** The type of the toast. */
  type: 'data-type',
  /** Present when the toast is being swiped. */
  swiping: 'data-swiping',
  /** The direction the toast is being swiped: `'up' | 'down' | 'left' | 'right'`. */
  swipeDirection: 'data-swipe-direction',
  /** Present when the toast is animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the toast is animating out. */
  endingStyle: 'data-ending-style',
} as const

export const ToastContentDataAttributes = {
  /** Present when the viewport is expanded. */
  expanded: 'data-expanded',
  /** Present when the toast is behind the frontmost toast. */
  behind: 'data-behind',
} as const

export const ToastTitleDataAttributes = {
  /** The type of the toast. */
  type: 'data-type',
} as const

export const ToastDescriptionDataAttributes = {
  /** The type of the toast. */
  type: 'data-type',
} as const

export const ToastCloseDataAttributes = {
  /** The type of the toast. */
  type: 'data-type',
} as const

export const ToastActionDataAttributes = {
  /** The type of the toast. */
  type: 'data-type',
} as const

export const ToastPositionerCssVariables = {
  /** The available width between the trigger and the edge of the viewport. */
  availableWidth: '--available-width',
  /** The available height between the trigger and the edge of the viewport. */
  availableHeight: '--available-height',
  /** The anchor's width. */
  anchorWidth: '--anchor-width',
  /** The anchor's height. */
  anchorHeight: '--anchor-height',
  /** The coordinates that this element is anchored to. */
  transformOrigin: '--transform-origin',
} as const

export const ToastPositionerDataAttributes = {
  /** Present when the anchor is hidden. */
  anchorHidden: 'data-anchor-hidden',
  /** Indicates which side the toast is positioned relative to the anchor. */
  side: 'data-side',
  /** Indicates how the toast is aligned relative to the specified side. */
  align: 'data-align',
} as const

export const ToastArrowDataAttributes = {
  /** Indicates which side the toast is positioned relative to the anchor. */
  side: 'data-side',
  /** Indicates how the toast is aligned relative to the specified side. */
  align: 'data-align',
  /** Present when the toast arrow is uncentered. */
  uncentered: 'data-uncentered',
} as const
