import type { HTMLAnchorAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'

export interface NavigationMenuChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export type NavigationMenuActivationDirection = 'left' | 'right' | 'up' | 'down' | null

export interface NavigationMenuRootActions {
  unmount: () => void
  close: () => void
}

export interface NavigationMenuRootState {
  /** If `true`, the popup is open. */
  open: boolean
  /** Whether the navigation menu is nested. */
  nested: boolean
}

export interface NavigationMenuRootProps<Value = any> extends Omit<
  PartProps<NavigationMenuRootState>,
  'ref'
> {
  ref?: HTMLElement | null | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the navigation menu popup after an externally
   *   controlled closing animation finishes. Call `preventUnmountOnClose()` in `onValueChange`
   *   first, otherwise the popup completes closing on its own.
   * - `close`: Closes the navigation menu imperatively when called.
   */
  actionsRef?: { current: NavigationMenuRootActions | null } | undefined
  /** Event handler called after any animations complete when the navigation menu is closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * The controlled value of the navigation menu item that should be currently open. When
   * non-nullish, the menu will be open. When nullish, the menu will be closed.
   * @default null
   */
  value?: Value | null | undefined
  /**
   * The uncontrolled value of the item that should be initially selected.
   * @default null
   */
  defaultValue?: Value | null | undefined
  /** Callback fired when the value changes. */
  onValueChange?:
    | ((value: Value | null, eventDetails: NavigationMenuChangeEventDetails) => void)
    | undefined
  /**
   * How long to wait before opening the navigation popup. Specified in milliseconds.
   * @default 50
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the navigation popup. Specified in milliseconds.
   * @default 50
   */
  closeDelay?: number | undefined
  /**
   * The orientation of the navigation menu.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
}

export interface NavigationMenuListState {
  /** If `true`, the popup is open. */
  open: boolean
}

export interface NavigationMenuListProps extends Omit<PartProps<NavigationMenuListState>, 'ref'> {
  ref?: HTMLUListElement | null | undefined
}

export interface NavigationMenuItemState {}

export interface NavigationMenuItemProps extends Omit<PartProps<NavigationMenuItemState>, 'ref'> {
  ref?: HTMLLIElement | null | undefined
  /**
   * A unique value that identifies this navigation menu item. If no value is provided, a unique
   * ID will be generated automatically. Use when controlling the navigation menu
   * programmatically.
   */
  value?: any
}

export interface NavigationMenuTriggerState {
  /** If `true`, the popup is open and the item is active. */
  open: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface NavigationMenuTriggerProps extends Omit<
  PartProps<NavigationMenuTriggerState>,
  'ref'
> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface NavigationMenuIconState {
  /** Whether the navigation menu is open and the item is active. */
  open: boolean
}

export interface NavigationMenuIconProps extends Omit<PartProps<NavigationMenuIconState>, 'ref'> {
  ref?: HTMLSpanElement | null | undefined
}

export interface NavigationMenuContentState {
  /** If `true`, the component is open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** The direction of the activation. */
  activationDirection: NavigationMenuActivationDirection
}

export interface NavigationMenuContentProps extends Omit<
  PartProps<NavigationMenuContentState>,
  'ref'
> {
  ref?: HTMLDivElement | null | undefined
  /**
   * Whether to keep the content mounted in the DOM while the popup is closed. Ensures the
   * content is present during server-side rendering for web crawlers.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface NavigationMenuLinkState {
  /** Whether the link is the currently active page. */
  active: boolean
}

export interface NavigationMenuLinkProps
  extends
    Omit<PartProps<NavigationMenuLinkState>, 'ref'>,
    Omit<HTMLAnchorAttributes, keyof PartProps> {
  ref?: HTMLAnchorElement | null | undefined
  /**
   * Whether the link is the currently active page.
   * @default false
   */
  active?: boolean | undefined
  /**
   * Whether to close the navigation menu when the link is clicked.
   * @default false
   */
  closeOnClick?: boolean | undefined
}

export interface NavigationMenuPortalProps extends Omit<PartProps<Record<string, never>>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
  /** Keeps the portal mounted while the popup is hidden. */
  keepMounted?: boolean | undefined
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
}

export interface NavigationMenuPositionerState {
  /** Whether the navigation menu is currently open. */
  open: boolean
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the anchor element is hidden. */
  anchorHidden: boolean
  /** Whether CSS transitions should be disabled. */
  instant: boolean
}

export interface NavigationMenuPositionerProps
  extends Omit<PartProps<NavigationMenuPositionerState>, 'ref'>, AnchorPositioningProps {
  ref?: HTMLDivElement | null | undefined
}

export interface NavigationMenuPopupState {
  /** If `true`, the popup is open. */
  open: boolean
  /** The transition status of the popup. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** The side of the anchor the popup is positioned on. */
  side: string
  /** The alignment of the popup relative to the anchor. */
  align: string
  /** Whether the anchor element is hidden. */
  anchorHidden: boolean
}

export interface NavigationMenuPopupProps extends Omit<PartProps<NavigationMenuPopupState>, 'ref'> {
  ref?: HTMLElement | null | undefined
  id?: string | undefined
}

export interface NavigationMenuViewportState {}

export interface NavigationMenuViewportProps extends Omit<
  PartProps<NavigationMenuViewportState>,
  'ref'
> {
  ref?: HTMLDivElement | null | undefined
  id?: string | undefined
}

export interface NavigationMenuBackdropState {
  /** If `true`, the popup is open. */
  open: boolean
  /** The transition status of the popup. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface NavigationMenuBackdropProps extends Omit<
  PartProps<NavigationMenuBackdropState>,
  'ref'
> {
  ref?: HTMLDivElement | null | undefined
}

export interface NavigationMenuArrowState {
  /** Whether the popup is currently open. */
  open: boolean
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the arrow cannot be centered on the anchor. */
  uncentered: boolean
}

export interface NavigationMenuArrowProps extends Omit<PartProps<NavigationMenuArrowState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
}
