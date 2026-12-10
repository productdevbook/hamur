import {
  BASE_UI_SWIPE_IGNORE_ATTRIBUTE,
  BASE_UI_SWIPE_IGNORE_SELECTOR,
  DRAWER_AXIS_LOCK_BIAS,
  DRAWER_AXIS_LOCK_SLOP,
} from '@hamur/ui-core'
import type { SwipeDirection } from '@hamur/ui-core'
import { getParentNode, isElement, isHTMLElement } from '@floating-ui/utils/dom'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains } from '@hamur/ui-utils/shadowDom'
import { isInteractiveElement } from './popups/element'
import { findScrollableTouchTarget, getElementAtPoint } from './scrollable'
import type { ScrollAxis } from './scrollable'

/** The attribute that marks the drawer's content, whose presses never start a pointer swipe. */
export const DRAWER_CONTENT_ATTRIBUTE = 'data-drawer-content'
export const DRAWER_CONTENT_SELECTOR = `[${DRAWER_CONTENT_ATTRIBUTE}]`

/** Selectors per axis of elements that hand touch drags along that axis to themselves. */
export const AXIS_SWIPE_IGNORE_SELECTORS: Record<ScrollAxis, string> = {
  horizontal: `[${BASE_UI_SWIPE_IGNORE_ATTRIBUTE}="x"]`,
  vertical: `[${BASE_UI_SWIPE_IGNORE_ATTRIBUTE}="y"]`,
}

/** What the viewport tracks of a touch to tell a drawer swipe from a scroll. */
export interface DrawerTouchScrollState {
  startX: number
  startY: number
  lastX: number
  lastY: number
  startedInPopup: boolean
  scrollTarget: HTMLElement | null
  hasCrossAxisGestureTarget: boolean
  allowSwipe: boolean | null
  preserveNativeCrossAxisScroll: boolean
  drawerAxisAttributed: boolean
}

export function isSwipeIgnoredTarget(target: Element | null): boolean {
  return Boolean(closest(target, BASE_UI_SWIPE_IGNORE_SELECTOR))
}

export function isDrawerContentTarget(target: Element | null): boolean {
  return Boolean(closest(target, DRAWER_CONTENT_SELECTOR))
}

export function getPopupSwipeSize(element: HTMLElement, direction: SwipeDirection): number {
  return direction === 'left' || direction === 'right' ? element.offsetWidth : element.offsetHeight
}

export function isRangeInput(
  target: EventTarget | null,
  win: ReturnType<typeof ownerWindow>,
): target is HTMLInputElement {
  return target instanceof win.HTMLInputElement && target.type === 'range'
}

function isTextSelectionControl(target: Element): target is HTMLInputElement | HTMLTextAreaElement {
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'
}

function hasExpandedSelectionWithinTarget(selection: Selection, target: Element): boolean {
  const anchorElement = isElement(selection.anchorNode)
    ? selection.anchorNode
    : selection.anchorNode?.parentElement
  const focusElement = isElement(selection.focusNode)
    ? selection.focusNode
    : selection.focusNode?.parentElement

  return (
    selection.containsNode(target, true) ||
    contains(target, anchorElement) ||
    contains(target, focusElement)
  )
}

/** Whether a text selection (in an input or in the page) touches `rootElement`. */
export function shouldIgnoreSwipeForTextSelection(
  doc: Document,
  rootElement: HTMLElement,
): boolean {
  const activeEl = activeElement(doc)
  if (activeEl && contains(rootElement, activeEl) && isTextSelectionControl(activeEl)) {
    const { selectionStart, selectionEnd } = activeEl
    if (selectionStart != null && selectionEnd != null && selectionStart < selectionEnd) {
      return true
    }
  }

  const selection = doc.getSelection?.()
  if (!selection || selection.isCollapsed) {
    return false
  }

  return hasExpandedSelectionWithinTarget(selection, rootElement)
}

/** Clears a text selection that began inside `popupElement` when a pointer swipe starts. */
export function clearSelectionWithin(popupElement: HTMLElement | null) {
  const doc = ownerDocument(popupElement)
  const selection = doc.getSelection?.()
  if (!selection || selection.isCollapsed) {
    return
  }

  const anchorElement = isElement(selection.anchorNode)
    ? selection.anchorNode
    : selection.anchorNode?.parentElement
  const focusElement = isElement(selection.focusNode)
    ? selection.focusNode
    : selection.focusNode?.parentElement

  if (!contains(popupElement, anchorElement) && !contains(popupElement, focusElement)) {
    return
  }

  selection.removeAllRanges()
}

export function isEventOnRangeInput(event: TouchEvent, win: ReturnType<typeof ownerWindow>) {
  return event.composedPath().some((pathTarget) => isRangeInput(pathTarget, win))
}

export function updateTouchScrollPosition(touchState: DrawerTouchScrollState, touch: Touch): void {
  touchState.lastX = touch.clientX
  touchState.lastY = touch.clientY
}

/**
 * Arbitrates a touchmove between the drawer swipe and a cross-axis gesture: a native scroll, or an
 * element marked with the cross-axis `data-base-ui-swipe-ignore` value.
 * Returns `true` when the move must be left alone — either because the cross axis already won the
 * gesture, or because neither axis has passed the slop yet and the gesture cannot be attributed.
 */
export function shouldYieldTouchMove(
  touchState: DrawerTouchScrollState,
  event: TouchEvent,
  touch: Touch,
  isVerticalScrollAxis: boolean,
): boolean {
  if (touchState.preserveNativeCrossAxisScroll) {
    return true
  }

  // Attribution happens once per gesture. Re-arbitrating after the drawer axis has won would let
  // the pre-attribution branches below fire mid-drag (the slop is measured from the touch origin,
  // which is never re-baselined), freezing the popup and dropping `preventDefault()`.
  if (
    touchState.drawerAxisAttributed ||
    touchState.allowSwipe === true ||
    !touchState.hasCrossAxisGestureTarget
  ) {
    return false
  }

  // A non-cancelable touchmove means the browser has already committed the gesture to a native
  // scroll; claiming it for the swipe would drag the popup alongside the scrolling content.
  if (!event.cancelable) {
    touchState.preserveNativeCrossAxisScroll = true
    return true
  }

  const drawerAxisGestureDelta = isVerticalScrollAxis
    ? touch.clientY - touchState.startY
    : touch.clientX - touchState.startX
  const crossAxisGestureDelta = isVerticalScrollAxis
    ? touch.clientX - touchState.startX
    : touch.clientY - touchState.startY
  const absDrawerAxisGestureDelta = Math.abs(drawerAxisGestureDelta)
  const absCrossAxisGestureDelta = Math.abs(crossAxisGestureDelta)

  if (
    absCrossAxisGestureDelta >= DRAWER_AXIS_LOCK_SLOP &&
    absCrossAxisGestureDelta > absDrawerAxisGestureDelta + DRAWER_AXIS_LOCK_BIAS
  ) {
    touchState.preserveNativeCrossAxisScroll = true
    return true
  }

  if (absDrawerAxisGestureDelta >= DRAWER_AXIS_LOCK_SLOP) {
    touchState.drawerAxisAttributed = true
    return false
  }

  // Neither axis has traveled past the slop yet, so the gesture cannot be attributed. Leave the
  // event alone: on iOS, `preventDefault()` on the first cancelable touchmove cancels native
  // scrolling for the entire gesture, which would lock a cross-axis scroll that only passes the
  // slop on a later move.
  return true
}

export function getScrollMetrics(scrollTarget: HTMLElement, axis: ScrollAxis) {
  if (axis === 'vertical') {
    const max = Math.max(0, scrollTarget.scrollHeight - scrollTarget.clientHeight)
    return { offset: scrollTarget.scrollTop, max }
  }

  const max = Math.max(0, scrollTarget.scrollWidth - scrollTarget.clientWidth)
  return { offset: scrollTarget.scrollLeft, max }
}

export function hasScrollableContentOnAxis(scrollTarget: HTMLElement, axis: ScrollAxis): boolean {
  return getScrollMetrics(scrollTarget, axis).max > 0
}

function shouldDismissFromStartEdge(direction: SwipeDirection, axis: ScrollAxis): boolean {
  return axis === 'vertical' ? direction === 'down' : direction === 'right'
}

export function isAtSwipeStartEdge(
  scrollTarget: HTMLElement,
  axis: ScrollAxis,
  direction: SwipeDirection,
): boolean {
  const dismissFromStartEdge = shouldDismissFromStartEdge(direction, axis)
  const { offset, max } = getScrollMetrics(scrollTarget, axis)
  return dismissFromStartEdge ? offset <= 0 : offset >= max
}

export function canSwipeFromScrollEdgeOnMove(
  scrollTarget: HTMLElement,
  axis: ScrollAxis,
  direction: SwipeDirection,
  delta: number,
): boolean {
  const dismissFromStartEdge = shouldDismissFromStartEdge(direction, axis)
  const movingTowardDismiss = dismissFromStartEdge ? delta > 0 : delta < 0
  if (!movingTowardDismiss) {
    return false
  }

  return isAtSwipeStartEdge(scrollTarget, axis, direction)
}

/**
 * The touch state a drawer viewport starts tracking on a touchstart: where it began, the scroller
 * under it on the drawer axis, whether a cross-axis scroller or ignore element is under it, and
 * whether the touch may swipe from the scroller's edge.
 */
export function createDrawerTouchScrollState(options: {
  touch: Pick<Touch, 'clientX' | 'clientY'>
  target: Element
  rootElement: HTMLElement
  elementAtPoint: Element | null
  popupElement: HTMLElement | null
  scrollAxis: ScrollAxis
  crossScrollAxis: ScrollAxis
  swipeDirection: SwipeDirection
}): DrawerTouchScrollState {
  const {
    touch,
    target,
    rootElement,
    elementAtPoint,
    popupElement,
    scrollAxis,
    crossScrollAxis,
    swipeDirection,
  } = options
  const scrollTarget = findScrollableTouchTarget(target, rootElement, scrollAxis)
  const hasCrossAxisGestureTarget =
    findScrollableTouchTarget(target, rootElement, crossScrollAxis) != null ||
    closest(elementAtPoint, AXIS_SWIPE_IGNORE_SELECTORS[crossScrollAxis]) != null

  let allowSwipe: boolean | null = null
  if (scrollTarget) {
    const canSwipeFromEdge = isAtSwipeStartEdge(scrollTarget, scrollAxis, swipeDirection)

    allowSwipe = canSwipeFromEdge ? null : false
  }

  return {
    startX: touch.clientX,
    startY: touch.clientY,
    lastX: touch.clientX,
    lastY: touch.clientY,
    startedInPopup: contains(popupElement, elementAtPoint),
    scrollTarget,
    hasCrossAxisGestureTarget,
    allowSwipe,
    preserveNativeCrossAxisScroll: false,
    drawerAxisAttributed: false,
  }
}

/** Whether an element under a touch makes the swipe ignore it: any ignore value but the cross axis'. */
export function isSwipeIgnoredForTouch(
  elementAtPoint: Element | null,
  crossScrollAxis: ScrollAxis,
): boolean {
  return Boolean(
    closest(
      elementAtPoint,
      `${BASE_UI_SWIPE_IGNORE_SELECTOR}:not(${AXIS_SWIPE_IGNORE_SELECTORS[crossScrollAxis]})`,
    ),
  )
}

const KEYBOARD_INPUT_TYPES = new Set([
  'email',
  'number',
  'password',
  'search',
  'tel',
  'text',
  'url',
])
const INPUT_TAP_HIT_SLOP = 16

export interface KeyboardTouchTarget {
  readonly focusTarget: HTMLElement
  readonly clickTarget: HTMLElement
}

// Returned by the point-based resolver when the lift point lands on another
// interactive/label element. It signals that the tap was intentionally rejected, so the
// caller must NOT fall back to the touchstart target (`touchend.target` stays at the
// touchstart node on mobile) — doing so would steal a tap meant for that element.
export const KEYBOARD_TAP_BLOCKED = Symbol('KeyboardTapBlocked')

export function isKeyboardInputElement(element: HTMLElement): boolean {
  if (element.isContentEditable) {
    return true
  }

  const win = ownerWindow(element)

  if (
    element instanceof win.HTMLTextAreaElement ||
    (element instanceof win.HTMLInputElement && KEYBOARD_INPUT_TYPES.has(element.type))
  ) {
    // Disabled controls can't focus or open the keyboard, so tap-to-focus must skip them —
    // otherwise the dispatched click fires handlers a native tap on a disabled control never would.
    return !element.matches(':disabled')
  }

  return false
}

// Inherited-editable descendants (no `contenteditable` attribute of their own) are not
// focusable, so focusing them is a no-op; resolve taps on them to the editing host.
function getContentEditableHost(element: HTMLElement): HTMLElement {
  let host = element
  while (host.parentElement?.isContentEditable) {
    host = host.parentElement
  }
  return host
}

export function resolveKeyboardInputTarget(target: EventTarget | null): HTMLElement | null {
  if (!isHTMLElement(target)) {
    return null
  }

  if (isKeyboardInputElement(target)) {
    return target.isContentEditable ? getContentEditableHost(target) : target
  }

  const label = closest(target, 'label')
  const control = label?.control ?? null

  return isHTMLElement(control) && isKeyboardInputElement(control) ? control : null
}

export function resolveKeyboardTouchTarget(target: EventTarget | null): KeyboardTouchTarget | null {
  if (!isHTMLElement(target)) {
    return null
  }

  const focusTarget = resolveKeyboardInputTarget(target)
  if (!focusTarget) {
    return null
  }

  return {
    focusTarget,
    clickTarget: target,
  }
}

export function resolveKeyboardTouchTargetFromPoint(
  root: Node,
  clientX: number,
  clientY: number,
): KeyboardTouchTarget | typeof KEYBOARD_TAP_BLOCKED | null {
  const exactTarget = getElementAtPoint(root, clientX, clientY)
  if (isHTMLElement(exactTarget)) {
    const exactKeyboardTarget = resolveKeyboardInputTarget(exactTarget)
    if (exactKeyboardTarget) {
      return {
        focusTarget: exactKeyboardTarget,
        clickTarget: exactTarget,
      }
    }
  }

  // Probing nearby points compensates for iOS retargeting taps while the page reacts
  // to the keyboard, but it must not steal a tap that lands on another interactive
  // element — that would suppress its click and focus a neighboring field instead.
  // `closest('label')` covers labels of non-keyboard controls (e.g. checkboxes).
  // Returning the blocked sentinel (rather than `null`) stops the caller from falling
  // back to the touchstart target, which would re-steal the very tap rejected here.
  if (isInteractiveElement(exactTarget) || closest(exactTarget, 'label') != null) {
    return KEYBOARD_TAP_BLOCKED
  }

  for (const [offsetX, offsetY] of [
    [0, INPUT_TAP_HIT_SLOP],
    [0, -INPUT_TAP_HIT_SLOP],
    [INPUT_TAP_HIT_SLOP, 0],
    [-INPUT_TAP_HIT_SLOP, 0],
  ]) {
    const keyboardTarget = resolveKeyboardInputTarget(
      getElementAtPoint(root, clientX + offsetX, clientY + offsetY),
    )

    if (keyboardTarget) {
      return {
        focusTarget: keyboardTarget,
        clickTarget: keyboardTarget,
      }
    }
  }

  return null
}

export function dispatchKeyboardClick(
  target: HTMLElement,
  touch: Pick<Touch, 'clientX' | 'clientY'>,
) {
  const win = ownerWindow(target)
  const ClickEvent = win.PointerEvent ?? win.MouseEvent

  target.dispatchEvent(
    new ClickEvent('click', {
      bubbles: true,
      cancelable: true,
      clientX: touch.clientX,
      clientY: touch.clientY,
      detail: 1,
      view: win,
    }),
  )
}

// Overrides the painted geometry WebKit samples when an element gains focus. The rect is
// hidden (opacity) rather than detached so layout is unaffected; the caller must restore
// synchronously before the next paint.
export function overrideGeometryDuringFocus(target: HTMLElement, translateY: number): () => void {
  const previousOpacity = target.style.opacity
  const previousTransform = target.style.transform
  const previousTransition = target.style.transition

  target.style.transition = 'none'
  target.style.opacity = '0'
  target.style.transform = `translateY(${translateY}px)`

  return () => {
    target.style.opacity = previousOpacity
    target.style.transform = previousTransform
    target.style.transition = previousTransition
  }
}

export function focusKeyboardInputWithoutPageScroll(target: HTMLElement) {
  const wasFocused = activeElement(ownerDocument(target)) === target
  // iOS Safari can still scroll the page for transformed sheets even with preventScroll.
  // Move the input off-screen only for the synchronous focus call; `preventScroll`
  // suppresses the in-page ancestor scrolling that would otherwise chase the fake rect.
  const restoreStyles = overrideGeometryDuringFocus(target, -2000)
  try {
    if (wasFocused) {
      target.blur()
    }
    target.focus({ preventScroll: true })
  } finally {
    restoreStyles()
  }
}

export function findKeyboardScrollTarget(
  target: HTMLElement,
  root: HTMLElement,
): HTMLElement | null {
  // Start at the parent: scrolling the focused field's own content (an overflowing
  // textarea is scrollable itself) can never move its box out from under the keyboard.
  // `getParentNode` crosses shadow boundaries so an input inside a shadow root still reaches
  // the drawer body scroller. Prefer an already-scrollable ancestor, then fall back to one
  // that only becomes scrollable once keyboard slack is added (overflow intent without
  // current overflow).
  const scrollStart = getParentNode(target)
  return (
    findScrollableTouchTarget(scrollStart, root, 'vertical') ??
    findScrollableTouchTarget(scrollStart, root, 'vertical', true)
  )
}
