import { ownerDocument } from '@hamur/ui-utils/owner'

// Touch-opened popups normally avoid scroll locking so users can still swipe outside to dismiss.
// Scroll lock is re-enabled only when the popup is effectively full-width.
// Treat popups with up to 20px of total horizontal gutter as full-width so common ~10px side
// padding still locks scroll, since that leaves too little outside space for a reliable swipe.
const VIEWPORT_WIDTH_TOLERANCE_PX = 20

/**
 * Whether a touch-opened anchored popup should lock scroll: only when the positioner width is
 * effectively viewport-sized.
 */
export function shouldTouchOpenLockScroll(
  enabled: boolean,
  touchOpen: boolean,
  positionerElement: HTMLElement | null,
) {
  if (!enabled || !touchOpen || positionerElement == null) {
    return false
  }

  const viewportWidth = ownerDocument(positionerElement).documentElement.clientWidth
  const popupWidth = positionerElement.offsetWidth

  return (
    viewportWidth > 0 && popupWidth > 0 && popupWidth >= viewportWidth - VIEWPORT_WIDTH_TOLERANCE_PX
  )
}

/** The `clip-path` that cuts the element's bounds out of a fullscreen backdrop. */
export function getBackdropClipPath(cutout: Element | null | undefined) {
  if (!cutout) {
    return undefined
  }
  const rect = cutout.getBoundingClientRect()
  return `polygon(0% 0%,100% 0%,100% 100%,0% 100%,0% 0%,${rect.left}px ${rect.top}px,${rect.left}px ${rect.bottom}px,${rect.right}px ${rect.bottom}px,${rect.right}px ${rect.top}px,${rect.left}px ${rect.top}px)`
}
