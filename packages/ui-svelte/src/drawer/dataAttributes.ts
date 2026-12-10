// The data attributes and CSS variables of the drawer parts, as upstream exports them.

export const DrawerBackdropDataAttributes = {
  /** Present when the drawer is open. */
  open: 'data-open',
  /** Present when the drawer is closed. */
  closed: 'data-closed',
  /** Present when the drawer begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the drawer is animating out. */
  endingStyle: 'data-ending-style',
} as const

export const DrawerBackdropCssVariables = {
  /** The swipe progress of the drawer gesture. */
  swipeProgress: '--drawer-swipe-progress',
} as const

export const DrawerPopupDataAttributes = {
  /** Present when the drawer is open. */
  open: 'data-open',
  /** Present when the drawer is closed. */
  closed: 'data-closed',
  /** Present when the drawer begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the drawer is animating out. */
  endingStyle: 'data-ending-style',
  /** Present when the drawer is at the expanded (full-height) snap point. */
  expanded: 'data-expanded',
  /** Present when a nested drawer is open. */
  nestedDrawerOpen: 'data-nested-drawer-open',
  /** Present when a nested drawer is being swiped. */
  nestedDrawerSwiping: 'data-nested-drawer-swiping',
  /** Present when the drawer is dismissed by swiping. */
  swipeDismiss: 'data-swipe-dismiss',
  /** Indicates the swipe direction: `'up' | 'down' | 'left' | 'right'`. */
  swipeDirection: 'data-swipe-direction',
  /** Present when the drawer is being swiped. */
  swiping: 'data-swiping',
} as const

export const DrawerPopupCssVariables = {
  /** The number of nested drawers that are currently open. */
  nestedDrawers: '--nested-drawers',
  /** The height of the drawer popup. */
  height: '--drawer-height',
  /** The height of the frontmost open drawer in the current nested drawer stack. */
  frontmostHeight: '--drawer-frontmost-height',
  /** The swipe movement on the X axis. */
  swipeMovementX: '--drawer-swipe-movement-x',
  /** The swipe movement on the Y axis. */
  swipeMovementY: '--drawer-swipe-movement-y',
  /** The snap point offset used for translating the drawer. */
  snapPointOffset: '--drawer-snap-point-offset',
  /** A scalar (0.1-1) used to scale the swipe release transition duration in CSS. */
  swipeStrength: '--drawer-swipe-strength',
} as const

export const DrawerSwipeAreaDataAttributes = {
  /** Present when the drawer is open. */
  open: 'data-open',
  /** Present when the drawer is closed. */
  closed: 'data-closed',
  /** Present when the swipe area is disabled. */
  disabled: 'data-disabled',
  /** Indicates the swipe direction: `'up' | 'down' | 'left' | 'right'`. */
  swipeDirection: 'data-swipe-direction',
  /** Present when the drawer is being swiped. */
  swiping: 'data-swiping',
} as const

export const DrawerViewportDataAttributes = {
  /** Present when the drawer is open. */
  open: 'data-open',
  /** Present when the drawer is closed. */
  closed: 'data-closed',
  /** Present when the drawer begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the drawer is animating out. */
  endingStyle: 'data-ending-style',
  /** Present when the drawer is nested within another drawer. */
  nested: 'data-nested',
} as const

export const DrawerViewportCssVariables = {
  /** The software keyboard inset, measured from the bottom edge of the layout viewport. */
  keyboardInset: '--drawer-keyboard-inset',
} as const

export const DrawerTriggerDataAttributes = {
  /** Present when the trigger is disabled. */
  disabled: 'data-disabled',
  /** Present when the corresponding drawer is open. */
  popupOpen: 'data-popup-open',
} as const

export const DrawerCloseDataAttributes = {
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
} as const
