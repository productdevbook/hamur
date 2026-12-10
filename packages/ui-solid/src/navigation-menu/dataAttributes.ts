// The data attributes and CSS variables of the navigation menu parts, as upstream exports them.

export const NavigationMenuContentDataAttributes = {
  /** Present when the component is open. */
  open: 'data-open',
  /** Present when the component is closed. */
  closed: 'data-closed',
  /** Present when the component is animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the component is animating out. */
  endingStyle: 'data-ending-style',
  /** Indicates the direction from which the content was activated: `'left' | 'right' | 'up' | 'down'`. */
  activationDirection: 'data-activation-direction',
} as const

export const NavigationMenuTriggerDataAttributes = {
  /** Present when the corresponding popup is open. */
  popupOpen: 'data-popup-open',
  /** Present when the trigger is pressed. */
  pressed: 'data-pressed',
  /** Present when the trigger is disabled. */
  disabled: 'data-disabled',
} as const

export const NavigationMenuPositionerCssVariables = {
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
  /** The fixed width of the positioner element. */
  positionerWidth: '--positioner-width',
  /** The fixed height of the positioner element. */
  positionerHeight: '--positioner-height',
} as const

export const NavigationMenuPositionerDataAttributes = {
  /** Present when the popup is open. */
  open: 'data-open',
  /** Present when the popup is closed. */
  closed: 'data-closed',
  /** Present when the anchor is hidden. */
  anchorHidden: 'data-anchor-hidden',
  /** Indicates which side the popup is positioned relative to the trigger. */
  side: 'data-side',
  /** Indicates how the popup is aligned relative to the specified side. */
  align: 'data-align',
  /** Present if animations should be instant. */
  instant: 'data-instant',
} as const

export const NavigationMenuBackdropDataAttributes = {
  /** Present when the popup is open. */
  open: 'data-open',
  /** Present when the popup is closed. */
  closed: 'data-closed',
  /** Present when the popup is animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the popup is animating out. */
  endingStyle: 'data-ending-style',
} as const

export const NavigationMenuPopupCssVariables = {
  /** The fixed width of the popup element. */
  popupWidth: '--popup-width',
  /** The fixed height of the popup element. */
  popupHeight: '--popup-height',
} as const

export const NavigationMenuPopupDataAttributes = {
  /** Present when the popup is open. */
  open: 'data-open',
  /** Present when the popup is closed. */
  closed: 'data-closed',
  /** Present when the popup is animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the popup is animating out. */
  endingStyle: 'data-ending-style',
  /** Present when the anchor is hidden. */
  anchorHidden: 'data-anchor-hidden',
  /** Indicates which side the popup is positioned relative to the trigger. */
  side: 'data-side',
  /** Indicates how the popup is aligned relative to the specified side. */
  align: 'data-align',
} as const

export const NavigationMenuArrowDataAttributes = {
  /** Present when the popup is open. */
  open: 'data-open',
  /** Present when the popup is closed. */
  closed: 'data-closed',
  /** Indicates which side the popup is positioned relative to the trigger. */
  side: 'data-side',
  /** Indicates how the popup is aligned relative to the specified side. */
  align: 'data-align',
  /** Present when the arrow is uncentered. */
  uncentered: 'data-uncentered',
} as const

export const NavigationMenuLinkDataAttributes = {
  /** Present when the link is the currently active page. */
  active: 'data-active',
} as const

export const NavigationMenuIconDataAttributes = {
  /** Present when the corresponding popup is open. */
  popupOpen: 'data-popup-open',
} as const
