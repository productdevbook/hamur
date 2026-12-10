import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { invoke } from '../internals/primitive'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DrawerRoot'
import type { DrawerSwipeDirection } from './context'

export interface DrawerPopupState {
  /** Whether the drawer is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** Whether the active snap point is the full-height expanded state. */
  expanded: boolean
  /** Whether the drawer is nested within a parent drawer. */
  nested: boolean
  /** Whether the drawer has nested drawers open. */
  nestedDrawerOpen: boolean
  /** Whether a nested drawer is currently being swiped. */
  nestedDrawerSwiping: boolean
  /** The swipe direction used to dismiss the drawer. */
  swipeDirection: DrawerSwipeDirection
  /** Whether the drawer is being swiped. */
  swiping: boolean
}

export interface DrawerPopupProps extends PartProps<DrawerPopupState> {
  /**
   * Determines the element to focus when the drawer is opened.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (first tabbable element or popup).
   * - `{ current }`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, or `false`/`undefined` to
   *   do nothing.
   */
  initialFocus?: any
  /**
   * Determines the element to focus when the drawer is closed.
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `{ current }`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, or `false`/`undefined` to
   *   do nothing.
   */
  finalFocus?: any
  [attribute: string]: any
}

const COMPOSITE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'])

/**
 * A container for the drawer contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerPopup(props: DrawerPopupProps): JSX.Element {
  // The runtime's key handling waits for the document's handlers, so the stop is the popup's own.
  const onKeyDown = (event: KeyboardEvent) => {
    invoke(props.onKeyDown, event)
    if (COMPOSITE_KEYS.has(event.key)) event.stopPropagation()
  }
  return createComponent(parts.Popup, merge(props, { onKeyDown }) as never)
}
