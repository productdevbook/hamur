// The navigation menu's geometry: which way the active item moved, where a popup sits relative to
// its trigger, and the sizes the shared popup animates between. Rects and sizes are passed in.

export type NavigationMenuOrientation = 'horizontal' | 'vertical'
export type NavigationMenuActivationDirection = 'left' | 'right' | 'up' | 'down'

export const NAVIGATION_MENU_OPEN_DELAY = 50
export const NAVIGATION_MENU_CLOSE_DELAY = 50
export const NAVIGATION_MENU_TRIGGER_IDENTIFIER = 'data-base-ui-navigation-menu-trigger'

export interface NavigationMenuSize {
  width: number
  height: number
}

export const NAVIGATION_MENU_DEFAULT_SIZE: NavigationMenuSize = { width: 0, height: 0 }

interface RectLike {
  left: number
  top: number
  width: number
  height: number
}

/**
 * The direction the active item moved along the menu's axis, or `null` when it did not move (a
 * trigger in the same position keeps the previous direction).
 */
export function getNavigationMenuActivationDirection(
  previous: Pick<RectLike, 'left' | 'top'>,
  next: Pick<RectLike, 'left' | 'top'>,
  orientation: NavigationMenuOrientation,
): NavigationMenuActivationDirection | null {
  if (orientation === 'horizontal' && next.left !== previous.left) {
    return next.left > previous.left ? 'right' : 'left'
  }

  if (orientation === 'vertical' && next.top !== previous.top) {
    return next.top > previous.top ? 'down' : 'up'
  }

  return null
}

/** The side of the trigger the popup sits on, from the centers of the two rects. */
export function getNavigationMenuPlacement(
  reference: RectLike,
  floating: RectLike,
): 'top' | 'right' | 'bottom' | 'left' {
  const deltaX = floating.left + floating.width / 2 - (reference.left + reference.width / 2)
  const deltaY = floating.top + floating.height / 2 - (reference.top + reference.height / 2)

  if (Math.abs(deltaX) >= Math.abs(deltaY)) {
    return deltaX >= 0 ? 'right' : 'left'
  }

  return deltaY >= 0 ? 'bottom' : 'top'
}

/**
 * The size the popup animates from when the content changes: the current size when it is being
 * resized, otherwise the last known one. `syncPositioner` tells the positioner must follow.
 */
export function getNavigationMenuMutationBaseline(options: {
  popupWidthVar: string
  popupHeightVar: string
  offsetWidth: number
  offsetHeight: number
  previous: NavigationMenuSize
}) {
  const { popupWidthVar, popupHeightVar, offsetWidth, offsetHeight, previous } = options
  const isResizing =
    popupWidthVar !== '' &&
    popupWidthVar !== 'auto' &&
    popupHeightVar !== '' &&
    popupHeightVar !== 'auto'

  if (!isResizing) {
    return { size: previous, syncPositioner: false }
  }

  return {
    size: {
      width: offsetWidth || previous.width,
      height: offsetHeight || previous.height,
    },
    syncPositioner: true,
  }
}

/**
 * Whether the switch to another trigger skips the next size sync: when another item was active and
 * the switch is a click, or the pointer is not a touch.
 */
export function shouldSkipNavigationMenuAutoSizeSync(options: {
  value: unknown
  itemValue: unknown
  eventType: string
  pointerType: string
}) {
  const { value, itemValue, eventType, pointerType } = options
  return value != null && value !== itemValue && (eventType === 'click' || pointerType !== 'touch')
}

/** Parses a fixed size the positioner kept in its custom properties; `null` unless both are positive. */
export function parseNavigationMenuFixedSize(
  width: string,
  height: string,
): NavigationMenuSize | null {
  const parsedWidth = parseFloat(width) || 0
  const parsedHeight = parseFloat(height) || 0

  if (parsedWidth <= 0 || parsedHeight <= 0) {
    return null
  }

  return { width: parsedWidth, height: parsedHeight }
}
