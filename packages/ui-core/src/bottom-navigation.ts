/**
 * The pure decisions of BottomNavigation: the defaults, the collapse on scroll from the scroll
 * position, the on-screen keyboard from the viewport's sizes, the arrow keys and the development
 * warnings. Nothing here reads the DOM.
 */

export type BottomNavigationCollapseOnScroll = 'never' | 'down' | 'up'

export const BOTTOM_NAVIGATION_DEFAULTS = {
  collapseOnScroll: 'never' as BottomNavigationCollapseOnScroll,
  scrollContainer: null,
  navigationKeys: true,
}

/** The custom property on the document element: the bar's border-box height while expanded. */
export const BOTTOM_NAVIGATION_HEIGHT = '--bottom-navigation-height'

/** The px a scroll back toward the start travels before the bar expands. */
export const BOTTOM_NAVIGATION_EXPAND_THRESHOLD = 10

/** The px the viewport shrinks by before it counts as an on-screen keyboard, as Drawer's. */
export const BOTTOM_NAVIGATION_KEYBOARD_THRESHOLD = 60

/** The most Items the platforms advise. */
export const BOTTOM_NAVIGATION_MAX_ITEMS = 5

export interface BottomNavigationScrollState {
  readonly collapsed: boolean
  /** The distance from the start where the scroll last changed direction. */
  readonly anchor: number
  /** The distance from the start at the last reading. */
  readonly last: number
  /** `1` away from the start, `-1` toward it, `0` before any move. */
  readonly direction: 1 | -1 | 0
}

export interface BottomNavigationScrollInput {
  collapseOnScroll: BottomNavigationCollapseOnScroll
  scrollTop: number
  /** `scrollHeight - clientHeight` of the scroll container. */
  maxScroll: number
  /** The bar's expanded height in px. */
  barHeight: number
}

/**
 * How far the content is from where the reader starts: the top for `'down'`, the end for `'up'`,
 * clamped to the scroll range (an overscroll bounce reads as the edge).
 */
export function getBottomNavigationScrollDistance(input: BottomNavigationScrollInput) {
  const max = Math.max(0, input.maxScroll)
  const top = Math.min(max, Math.max(0, input.scrollTop))
  return input.collapseOnScroll === 'up' ? max - top : top
}

/** An expanded bar at the current position, with no direction yet. */
export function createBottomNavigationScrollState(
  input: BottomNavigationScrollInput,
): BottomNavigationScrollState {
  const at = getBottomNavigationScrollDistance(input)
  return { collapsed: false, anchor: at, last: at, direction: 0 }
}

/** The state after an expansion from outside the scroll (focus, a press, a new active Link). */
export function expandBottomNavigationScroll(
  state: BottomNavigationScrollState,
): BottomNavigationScrollState {
  return { collapsed: false, anchor: state.last, last: state.last, direction: 0 }
}

/**
 * The collapse after a scroll. The bar collapses once the content has moved away from the start by
 * more than the bar's height since the last change of direction, while it is further than the
 * bar's height from the start; it expands on a move back past the threshold, at the start and at
 * the other end. With `'never'` it stays expanded.
 */
export function reduceBottomNavigationScroll(
  state: BottomNavigationScrollState,
  input: BottomNavigationScrollInput,
): BottomNavigationScrollState {
  if (input.collapseOnScroll === 'never') return createBottomNavigationScrollState(input)
  const at = getBottomNavigationScrollDistance(input)
  if (at === state.last) return state
  const direction = at > state.last ? 1 : -1
  const anchor = direction === state.direction ? state.anchor : state.last
  const end = Math.max(0, input.maxScroll)
  let collapsed = state.collapsed
  if (at <= 0 || at >= end) collapsed = false
  else if (direction > 0 && at - anchor > input.barHeight && at > input.barHeight) collapsed = true
  else if (direction < 0 && anchor - at > BOTTOM_NAVIGATION_EXPAND_THRESHOLD) collapsed = false
  return { collapsed, anchor, last: at, direction }
}

export interface BottomNavigationKeyboardInput {
  /** Whether an editable element (a text `input`, a `textarea`, `contenteditable`) has focus. */
  editable: boolean
  /** The layout viewport's height (`innerHeight`). */
  layoutHeight: number
  /** The largest layout viewport height seen at the current width. */
  largestLayoutHeight: number
  /** The visual viewport's height, `null` without one. */
  visualHeight: number | null
  /** The visual viewport's scale. */
  scale: number
  /** The height of the VirtualKeyboard API's `boundingRect`, `0` without one. */
  keyboardHeight: number
}

/**
 * Whether an on-screen keyboard is open: an editable element has focus and the VirtualKeyboard API
 * reports a keyboard, the visual viewport is shorter than the layout viewport, or the layout
 * viewport is shorter than the largest it has been at this width. `null` while pinch-zoomed: the
 * reading is ignored.
 */
export function isBottomNavigationKeyboardOpen(
  input: BottomNavigationKeyboardInput,
): boolean | null {
  if (!input.editable) return false
  if (input.keyboardHeight > 0) return true
  if (input.scale !== 1) return null
  if (
    input.visualHeight !== null &&
    input.layoutHeight - input.visualHeight > BOTTOM_NAVIGATION_KEYBOARD_THRESHOLD
  ) {
    return true
  }
  return input.largestLayoutHeight - input.layoutHeight > BOTTOM_NAVIGATION_KEYBOARD_THRESHOLD
}

/** The keys `navigationKeys` handles. */
export const BOTTOM_NAVIGATION_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End'])

/**
 * The Item a key moves focus to from the Item at `index` (its Link, or its trigger): Right the
 * next and Left the previous, swapped right to left, with no wrap; Home the first, End the last.
 * `null` for another key, focus on no Item, or no move.
 */
export function getBottomNavigationKeyTarget(
  key: string,
  index: number,
  count: number,
  rtl: boolean,
): number | null {
  if (index < 0 || index >= count) return null
  let next: number
  switch (key) {
    case 'ArrowRight':
      next = index + (rtl ? -1 : 1)
      break
    case 'ArrowLeft':
      next = index + (rtl ? 1 : -1)
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = count - 1
      break
    default:
      return null
  }
  return next < 0 || next >= count || next === index ? null : next
}

export const BOTTOM_NAVIGATION_ACTIVE_WARNING =
  'BottomNavigation: more than one Link is `active`, so more than one link is announced as the ' +
  'current page. Pass `active` to the Link of the current destination only.'

export const BOTTOM_NAVIGATION_ITEMS_WARNING =
  `BottomNavigation: more than ${BOTTOM_NAVIGATION_MAX_ITEMS} Items are rendered, which leaves ` +
  'each destination too narrow to read and to press. Keep five or fewer, and put the others in a ' +
  'popup opened from the last Item.'

export const BOTTOM_NAVIGATION_HREF_WARNING =
  'BottomNavigation: a Link renders an `<a>` without `href`, which is a placeholder, not a ' +
  'link: it is not focusable and is not announced as a link. Pass `href`, or `render` your ' +
  "router's link."

export const BOTTOM_NAVIGATION_NAME_WARNING =
  'BottomNavigation: a Link has no accessible name, so screen readers announce it without saying ' +
  'where it goes. Render a <BottomNavigation.Label> inside it, or pass `aria-label` to an ' +
  'icon-only Link.'

export const BOTTOM_NAVIGATION_ROOTS_WARNING =
  'BottomNavigation: a second Root is mounted in the document, and both write ' +
  `\`${BOTTOM_NAVIGATION_HEIGHT}\` on the document element, so the page is padded for one of ` +
  'them. Render one BottomNavigation per document.'

export interface BottomNavigationCounts {
  /** The Items of the Root. */
  items: number
  /** The Links that are `active`. */
  active: number
}

/** The warnings for the Root's Items and active Links. */
export function getBottomNavigationWarnings(counts: BottomNavigationCounts): string[] {
  const warnings: string[] = []
  if (counts.active > 1) warnings.push(BOTTOM_NAVIGATION_ACTIVE_WARNING)
  if (counts.items > BOTTOM_NAVIGATION_MAX_ITEMS) warnings.push(BOTTOM_NAVIGATION_ITEMS_WARNING)
  return warnings
}

export interface BottomNavigationLinkFacts {
  /** Whether the Link renders an `<a>`. */
  anchor: boolean
  href: boolean
  /** Whether it has `aria-label` or `aria-labelledby` (a Label gives it the latter). */
  named: boolean
}

/** The warnings for a bound Link. */
export function getBottomNavigationLinkWarnings(link: BottomNavigationLinkFacts): string[] {
  const warnings: string[] = []
  if (link.anchor && !link.href) warnings.push(BOTTOM_NAVIGATION_HREF_WARNING)
  if (!link.named) warnings.push(BOTTOM_NAVIGATION_NAME_WARNING)
  return warnings
}
