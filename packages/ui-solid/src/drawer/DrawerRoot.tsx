import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { drawerPrimitive, drawerProviderPrimitive, drawerTags } from '@hamur/ui-dom/drawer'
import { popupParts } from '../internals/primitive-popup'
import type {
  DrawerChangeEventDetails,
  DrawerHandle,
  DrawerSnapPoint,
  DrawerSnapPointChangeEventDetails,
  DrawerSwipeDirection,
} from './context'

export const parts = popupParts(drawerPrimitive, drawerTags, 'Drawer', drawerProviderPrimitive)

export interface DrawerRootActions {
  unmount: () => void
  close: () => void
}

export interface DrawerRootProps<Payload = unknown> {
  /** Whether the drawer is currently open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /** Whether the drawer is initially open. To render a controlled drawer, use `open`. */
  defaultOpen?: boolean | undefined
  /**
   * Determines if the drawer enters a modal state when open.
   * - `true`: user interaction is limited to just the drawer: focus is trapped, document page
   *   scroll is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the drawer, but document page scroll is not locked
   *   and pointer interactions outside of it remain enabled.
   * @default true
   */
  modal?: boolean | 'trap-focus' | undefined
  /** Event handler called when the drawer is opened or closed. */
  onOpenChange?: ((open: boolean, details: DrawerChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the drawer is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Whether to prevent the drawer from closing on outside presses. For non-modal drawers, this
   * also prevents the drawer from closing when focus moves outside of it.
   * @default false
   */
  disablePointerDismissal?: boolean | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase after an externally controlled closing animation
   *   finishes. Call `preventUnmountOnClose()` in `onOpenChange` first.
   * - `close`: Closes the drawer imperatively when called.
   */
  actionsRef?: { current: DrawerRootActions | null } | undefined
  /** A handle to associate the drawer with detached triggers. */
  handle?: DrawerHandle<Payload> | undefined
  /** ID of the trigger that the drawer is associated with. Controlled. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the drawer is associated with initially. */
  defaultTriggerId?: string | null | undefined
  /**
   * The swipe direction used to dismiss the drawer.
   * @default 'down'
   */
  swipeDirection?: DrawerSwipeDirection | undefined
  /**
   * Snap points used to position the drawer. Numbers between 0 and 1 are fractions of the
   * viewport height, numbers greater than 1 are pixel values, strings use `px`/`rem` units.
   */
  snapPoints?: DrawerSnapPoint[] | undefined
  /**
   * Disables velocity-based snap skipping so drag distance determines the next snap point.
   * @default false
   */
  snapToSequentialPoints?: boolean | undefined
  /** The currently active snap point. Use with `onSnapPointChange` to control the snap point. */
  snapPoint?: DrawerSnapPoint | null | undefined
  /** The initial snap point value when uncontrolled. */
  defaultSnapPoint?: DrawerSnapPoint | null | undefined
  /** Callback fired when the snap point changes. */
  onSnapPointChange?:
    | ((snapPoint: DrawerSnapPoint | null, details: DrawerSnapPointChangeEventDetails) => void)
    | undefined
  /** The content: nodes, or a function that receives the `payload` of the active trigger. */
  children?: JSX.Element | ((arg: { payload: Payload | undefined }) => JSX.Element)
}

/**
 * Groups all parts of the drawer.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerRoot<Payload = unknown>(props: DrawerRootProps<Payload>): JSX.Element {
  return createComponent(parts.Root, props as never)
}
