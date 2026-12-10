import type { Snippet } from 'svelte'
import type { SwipeDirection } from '@hamur/ui-core'
import type { DrawerHandle } from '@hamur/ui-dom/drawer'
import type { PartProps } from '../internals/primitive.svelte'
import type {
  DialogBackdropProps,
  DialogCloseProps,
  DialogDescriptionProps,
  DialogPortalProps,
  DialogTitleProps,
  DialogTriggerProps,
} from '../dialog/types'

export type { DialogTriggerState as DrawerTriggerState } from '../dialog/types'

export type DrawerSwipeDirection = SwipeDirection
export type DrawerSnapPoint = number | string

export interface DrawerChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface DrawerSnapPointChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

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
  /** The content of the drawer. Receives the `payload` of the active trigger. */
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export interface DrawerTriggerProps extends DialogTriggerProps {}

export interface DrawerPortalProps extends DialogPortalProps {}

export interface DrawerBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface DrawerBackdropProps extends DialogBackdropProps {}

export interface DrawerViewportState {
  /** Whether the drawer is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** Whether the drawer is nested within another drawer. */
  nested: boolean
  /** Whether the drawer has nested drawers open. */
  nestedDialogOpen: boolean
}

export interface DrawerViewportProps extends PartProps<DrawerViewportState> {}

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
}

export interface DrawerContentProps extends PartProps<Record<string, never>> {}

export interface DrawerTitleProps extends DialogTitleProps {}

export interface DrawerDescriptionProps extends DialogDescriptionProps {}

export interface DrawerCloseProps extends DialogCloseProps {}

export interface DrawerSwipeAreaState {
  /** Whether the drawer is currently open. */
  open: boolean
  /** Whether the swipe area is currently being swiped. */
  swiping: boolean
  /** The swipe direction that opens the drawer. */
  swipeDirection: DrawerSwipeDirection
  /** Whether the swipe area is disabled. */
  disabled: boolean
}

export interface DrawerSwipeAreaProps extends PartProps<DrawerSwipeAreaState> {
  /**
   * Whether the swipe area is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The swipe direction that opens the drawer.
   * Defaults to the opposite of `Drawer.Root` `swipeDirection`.
   */
  swipeDirection?: DrawerSwipeDirection | undefined
  /** The id of the swipe area. */
  id?: string | undefined
}

export interface DrawerProviderProps {
  children?: Snippet | undefined
}

export interface DrawerIndentState {
  /** Whether any drawer within the nearest `<Drawer.Provider>` is open. */
  active: boolean
}

export interface DrawerIndentProps extends PartProps<DrawerIndentState> {}

export interface DrawerIndentBackgroundState {
  /** Whether any drawer within the nearest `<Drawer.Provider>` is open. */
  active: boolean
}

export interface DrawerIndentBackgroundProps extends PartProps<DrawerIndentBackgroundState> {}

export interface DrawerVirtualKeyboardProviderProps {
  children?: Snippet | undefined
}

export type DrawerProviderRootProps = DrawerProviderProps
export type DrawerProviderIndentProps = DrawerIndentProps
export type DrawerProviderIndentBackgroundProps = DrawerIndentBackgroundProps
