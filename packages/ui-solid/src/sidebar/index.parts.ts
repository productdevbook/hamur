import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SidebarCollapsedTo, SidebarLabels, SidebarLength, SidebarSide } from '@hamur/ui-core'
import type { SidebarActions, SidebarHandle } from '@hamur/ui-dom/sidebar'
import type { PartProps } from '../internals/Element'
import { sidebarGroupParts, sidebarMenuItemParts, sidebarParts } from './SidebarParts'
import type {
  SidebarGroupChangeEventDetails,
  SidebarGroupState,
  SidebarMenuItemChangeEventDetails,
  SidebarMenuItemState,
  SidebarRootChangeEventDetails,
  SidebarRootDrawerChangeEventDetails,
  SidebarRootState,
  SidebarRootWidthChangeEventDetails,
  SidebarSubmenuState,
} from './SidebarParts'

export { createSidebarHandle as createHandle, SidebarHandle as Handle } from '@hamur/ui-dom/sidebar'

/**
 * Groups all parts of the sidebar and sets `--sidebar-width` on its element. Inline beside the
 * content on wide screens (expanded, a rail of icons or hidden), a modal drawer under
 * `drawerQuery`. Renders a `<div>` element.
 */
export function Root(props: SidebarRootProps): JSX.Element {
  return createComponent(sidebarParts.Root, props as never)
}

export interface SidebarRootProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the sidebar is expanded on wide screens. Closed, it shows as `collapsedTo`.
   *
   * To render an uncontrolled sidebar, use the `defaultOpen` prop instead.
   */
  open?: boolean | undefined
  /**
   * Whether the sidebar is initially expanded on wide screens.
   * @default true
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the sidebar is expanded or collapsed on wide screens.
   */
  onOpenChange?: ((open: boolean, eventDetails: SidebarRootChangeEventDetails) => void) | undefined
  /**
   * What a closed sidebar shows on wide screens: a rail of icons, or nothing.
   * @default 'rail'
   */
  collapsedTo?: SidebarCollapsedTo | undefined
  /**
   * Whether the drawer is open on narrow screens. It starts closed and closes when the drawer
   * query stops matching.
   */
  drawerOpen?: boolean | undefined
  /**
   * Event handler called when the drawer is opened or closed.
   */
  onDrawerOpenChange?:
    | ((open: boolean, eventDetails: SidebarRootDrawerChangeEventDetails) => void)
    | undefined
  /**
   * The media query under which the sidebar is a modal drawer; `null` never uses the drawer.
   * @default '(max-width: 767px)'
   */
  drawerQuery?: string | null | undefined
  /**
   * The edge of the layout the sidebar is on: the left in left-to-right, the right in
   * right-to-left for `start`.
   * @default 'start'
   */
  side?: SidebarSide | undefined
  /**
   * The expanded width in pixels. Use when controlled.
   */
  width?: number | undefined
  /**
   * The expanded width in pixels when initially rendered.
   * @default 256
   */
  defaultWidth?: number | undefined
  /**
   * Event handler called when the width changes.
   */
  onWidthChange?:
    | ((width: number, eventDetails: SidebarRootWidthChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called once a resize ends: a drag released, a key pressed.
   */
  onWidthCommitted?:
    | ((width: number, eventDetails: SidebarRootWidthChangeEventDetails) => void)
    | undefined
  /**
   * The smallest width: pixels, or a CSS length in `px`, `rem`, `em`, `vw`, `vh` or `%` of the
   * viewport.
   * @default 192
   */
  minWidth?: SidebarLength | undefined
  /**
   * The largest width, as `minWidth`; also capped by the viewport's width.
   * @default 480
   */
  maxWidth?: SidebarLength | undefined
  /**
   * Dragging narrower than this many pixels collapses the sidebar; `null` stops the drag at
   * `minWidth`.
   * @default null
   */
  collapseThreshold?: number | null | undefined
  /**
   * The pixels an arrow key moves the resize handle.
   * @default 8
   */
  step?: number | undefined
  /**
   * The pixels Shift with an arrow key, Page Up or Page Down move the resize handle.
   * @default 64
   */
  largeStep?: number | undefined
  /**
   * The keyboard shortcut that toggles the sidebar (`Mod` is Command on Apple platforms, Control
   * elsewhere); `null` turns it off.
   * @default 'Mod+B'
   */
  shortcut?: string | null | undefined
  /**
   * Keeps `open` and the width across reloads under this key while they are uncontrolled; off
   * when absent.
   */
  storageKey?: string | undefined
  /**
   * Where `storageKey` keeps the state: a cookie a server can read with `readSidebarStorage`, or
   * `localStorage`.
   * @default 'cookie'
   */
  storage?: 'cookie' | 'local' | undefined
  /**
   * Whether a press on a link in the drawer closes it.
   * @default true
   */
  closeOnNavigate?: boolean | undefined
  /**
   * Whether Up, Down, Home and End move between the items of a Nav.
   * @default true
   */
  navigationKeys?: boolean | undefined
  /**
   * The element the drawer focuses when it opens; the Panel by default.
   */
  initialFocus?: any
  /**
   * The element focused when the drawer closes, or when the panel is hidden with focus inside;
   * the Trigger by default.
   */
  finalFocus?: any
  /**
   * A ref to imperative actions: `toggle`, `open`, `close`, `setWidth` and `resetWidth`.
   */
  actionsRef?: { current: SidebarActions | null } | undefined
  /**
   * The texts of the sidebar: `sidebar` ("Sidebar"), `trigger` ("Sidebar"), `close` ("Close
   * sidebar"), `width` ("{value} pixels") and `collapsed` ("Collapsed").
   */
  labels?: Partial<SidebarLabels> | undefined
  /**
   * A handle from `Sidebar.createHandle()`, to toggle the sidebar from outside the Root.
   */
  handle?: SidebarHandle | undefined
}

/** A button that expands and collapses the sidebar, or opens the drawer. Renders a `<button>` element. */
export function Trigger(props: SidebarTriggerProps): JSX.Element {
  return createComponent(sidebarParts.Trigger, props as never)
}

export interface SidebarTriggerProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * The accessible name; the label of `labels` by default.
   */
  'aria-label'?: string | undefined
}

/** The sidebar itself: inline, `inert` while hidden; a modal dialog in drawer mode. Renders a `<div>` element. */
export function Panel(props: SidebarPanelProps): JSX.Element {
  return createComponent(sidebarParts.Panel, props as never)
}

export interface SidebarPanelProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The drawer's accessible name; `labels.sidebar` by default.
   */
  'aria-label'?: string | undefined
}

/** A button that collapses the sidebar, or closes the drawer. Renders a `<button>` element. */
export function Close(props: SidebarCloseProps): JSX.Element {
  return createComponent(sidebarParts.Close, props as never)
}

export interface SidebarCloseProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * The accessible name; the label of `labels` by default.
   */
  'aria-label'?: string | undefined
}

/** The edge that resizes the sidebar, a separator valued in pixels. Renders a `<div>` element. */
export function ResizeHandle(props: SidebarResizeHandleProps): JSX.Element {
  return createComponent(sidebarParts.ResizeHandle, props as never)
}

export interface SidebarResizeHandleProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The accessible name; the label of `labels` by default.
   */
  'aria-label'?: string | undefined
}

/** An area at the edge of the screen that opens the drawer with a swipe. Renders a `<div>` element. */
export function SwipeArea(props: SidebarSwipeAreaProps): JSX.Element {
  return createComponent(sidebarParts.SwipeArea, props as never)
}

export interface SidebarSwipeAreaProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

/** The top of the panel. Renders a `<div>` element. */
export function Header(props: SidebarHeaderProps): JSX.Element {
  return createComponent(sidebarParts.Header, props as never)
}

export interface SidebarHeaderProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

/** The scrolling middle of the panel. Renders a `<div>` element. */
export function Content(props: SidebarContentProps): JSX.Element {
  return createComponent(sidebarParts.Content, props as never)
}

export interface SidebarContentProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

/** The bottom of the panel. Renders a `<div>` element. */
export function Footer(props: SidebarFooterProps): JSX.Element {
  return createComponent(sidebarParts.Footer, props as never)
}

export interface SidebarFooterProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

/** A navigation landmark around menus. Renders a `<nav>` element. */
export function Nav(props: SidebarNavProps): JSX.Element {
  return createComponent(sidebarParts.Nav, props as never)
}

export interface SidebarNavProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {}

/** A list of items; `data-level` is its depth. Renders a `<ul>` element. */
export function Menu(props: SidebarMenuProps): JSX.Element {
  return createComponent(sidebarParts.Menu, props as never)
}

export interface SidebarMenuProps
  extends
    PartProps<SidebarRootState>,
    Omit<JSX.HTMLAttributes<HTMLUListElement>, 'class' | 'style' | 'ref' | 'children'> {}

/** A group, named by its GroupLabel. Renders a `<div>` element. */
export function Group(props: SidebarGroupProps): JSX.Element {
  return createComponent(sidebarGroupParts.Root, props as never)
}

export interface SidebarGroupProps
  extends
    PartProps<SidebarGroupState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the group shows its content, when it has a GroupTrigger. Use when controlled.
   */
  open?: boolean | undefined
  /**
   * Whether the group initially shows its content.
   * @default true
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the GroupTrigger shows or hides the content.
   */
  onOpenChange?: ((open: boolean, eventDetails: SidebarGroupChangeEventDetails) => void) | undefined
}

/** The name of the group. Renders a `<div>` element. */
export function GroupLabel(props: SidebarGroupLabelProps): JSX.Element {
  return createComponent(sidebarGroupParts.Label, props as never)
}

export interface SidebarGroupLabelProps
  extends
    PartProps<SidebarGroupState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

/** A button that shows and hides the group's content. Renders a `<button>` element. */
export function GroupTrigger(props: SidebarGroupTriggerProps): JSX.Element {
  return createComponent(sidebarGroupParts.Trigger, props as never)
}

export interface SidebarGroupTriggerProps
  extends
    PartProps<SidebarGroupState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

/** The items of the group. Renders a `<div>` element. */
export function GroupContent(props: SidebarGroupContentProps): JSX.Element {
  return createComponent(sidebarGroupParts.Content, props as never)
}

export interface SidebarGroupContentProps
  extends
    PartProps<SidebarGroupState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Allows the browser's built-in page search to find and expand the hidden items.
   * @default true
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while it is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/** A button for an action of the group. Renders a `<button>` element. */
export function GroupAction(props: SidebarGroupActionProps): JSX.Element {
  return createComponent(sidebarGroupParts.Action, props as never)
}

export interface SidebarGroupActionProps
  extends
    PartProps<SidebarGroupState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

/** One item of a menu. Renders an `<li>` element. */
export function MenuItem(props: SidebarMenuItemProps): JSX.Element {
  return createComponent(sidebarMenuItemParts.Root, props as never)
}

export interface SidebarMenuItemProps
  extends
    PartProps<SidebarMenuItemState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the inline submenu is shown. Use when controlled.
   */
  open?: boolean | undefined
  /**
   * Whether the inline submenu is initially shown.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the SubmenuTrigger shows or hides the inline submenu.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: SidebarMenuItemChangeEventDetails) => void)
    | undefined
}

/** The item's link; `aria-current="page"` while `active`. Renders an `<a>` element. */
export function MenuButton(props: SidebarMenuButtonProps): JSX.Element {
  return createComponent(sidebarMenuItemParts.Button, props as never)
}

export interface SidebarMenuButtonProps
  extends
    PartProps<SidebarMenuItemState>,
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the item is the current page.
   * @default false
   */
  active?: boolean | undefined
}

/** The text of the item. Renders a `<span>` element. */
export function MenuLabel(props: SidebarMenuLabelProps): JSX.Element {
  return createComponent(sidebarMenuItemParts.Label, props as never)
}

export interface SidebarMenuLabelProps
  extends
    PartProps<SidebarMenuItemState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

/** A count or status of the item. Renders a `<span>` element. */
export function MenuBadge(props: SidebarMenuBadgeProps): JSX.Element {
  return createComponent(sidebarMenuItemParts.Badge, props as never)
}

export interface SidebarMenuBadgeProps
  extends
    PartProps<SidebarMenuItemState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

/** A button for an action of the item. Renders a `<button>` element. */
export function MenuAction(props: SidebarMenuActionProps): JSX.Element {
  return createComponent(sidebarMenuItemParts.Action, props as never)
}

export interface SidebarMenuActionProps
  extends
    PartProps<SidebarMenuItemState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

/** A button that shows and hides the item's Submenu. Renders a `<button>` element. */
export function SubmenuTrigger(props: SidebarSubmenuTriggerProps): JSX.Element {
  return createComponent(sidebarMenuItemParts.SubmenuTrigger, props as never)
}

export interface SidebarSubmenuTriggerProps
  extends
    PartProps<SidebarMenuItemState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

/** The nested items of the item; a flyout in the rail. Renders a `<div>` element. */
export function Submenu(props: SidebarSubmenuProps): JSX.Element {
  return createComponent(sidebarMenuItemParts.Submenu, props as never)
}

export interface SidebarSubmenuProps
  extends
    PartProps<SidebarSubmenuState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Allows the browser's built-in page search to find and expand the hidden items.
   * @default true
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while it is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}
