import type {
  SidebarCollapsedTo,
  SidebarDrawerOpenChangeEventDetails,
  SidebarLabels,
  SidebarLength,
  SidebarOpenChangeEventDetails,
  SidebarSectionChangeEventDetails,
  SidebarSide,
  SidebarWidthChangeEventDetails,
} from '@hamur/ui-core'
import type {
  SidebarActions,
  SidebarHandle,
  sidebarGroupPrimitive,
  sidebarMenuItemPrimitive,
  sidebarPrimitive,
} from '@hamur/ui-dom/sidebar'
import type { HTMLAnchorAttributes } from 'svelte/elements'
import type { PartPropsOf, RootProps } from '../internals/primitive.svelte'

type Sidebar = typeof sidebarPrimitive
type Group = typeof sidebarGroupPrimitive
type Item = typeof sidebarMenuItemPrimitive

export type SidebarRootChangeEventDetails = SidebarOpenChangeEventDetails
export type SidebarRootDrawerChangeEventDetails = SidebarDrawerOpenChangeEventDetails
export type SidebarRootWidthChangeEventDetails = SidebarWidthChangeEventDetails
export type SidebarGroupChangeEventDetails = SidebarSectionChangeEventDetails
export type SidebarMenuItemChangeEventDetails = SidebarSectionChangeEventDetails

interface RootOwnProps {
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

interface MenuItemOwnProps {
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

interface ButtonProps {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

interface GroupProps {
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

interface HiddenProps {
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

interface MenuButtonProps {
  /**
   * Whether the item is the current page.
   * @default false
   */
  active?: boolean | undefined
}

export type SidebarRootProps = RootProps<Sidebar, 'root'> & RootOwnProps
export type SidebarTriggerProps = PartPropsOf<Sidebar, 'trigger'> & ButtonProps
export type SidebarPanelProps = PartPropsOf<Sidebar, 'panel'>
export type SidebarCloseProps = PartPropsOf<Sidebar, 'close'> & ButtonProps
export type SidebarResizeHandleProps = PartPropsOf<Sidebar, 'resizeHandle'>
export type SidebarSwipeAreaProps = PartPropsOf<Sidebar, 'swipeArea'>
export type SidebarHeaderProps = PartPropsOf<Sidebar, 'header'>
export type SidebarContentProps = PartPropsOf<Sidebar, 'content'>
export type SidebarFooterProps = PartPropsOf<Sidebar, 'footer'>
export type SidebarNavProps = PartPropsOf<Sidebar, 'nav'>
export type SidebarMenuProps = PartPropsOf<Sidebar, 'menu'>
export type SidebarGroupProps = RootProps<Group, 'root'> & GroupProps
export type SidebarGroupLabelProps = PartPropsOf<Group, 'label'>
export type SidebarGroupTriggerProps = PartPropsOf<Group, 'trigger'> & ButtonProps
export type SidebarGroupContentProps = PartPropsOf<Group, 'content'> & HiddenProps
export type SidebarGroupActionProps = PartPropsOf<Group, 'action'> & ButtonProps
export type SidebarMenuItemProps = RootProps<Item, 'root'> & MenuItemOwnProps
export type SidebarMenuButtonProps = PartPropsOf<Item, 'button'> &
  Omit<HTMLAnchorAttributes, keyof PartPropsOf<Item, 'button'>> &
  MenuButtonProps
export type SidebarMenuLabelProps = PartPropsOf<Item, 'label'>
export type SidebarMenuBadgeProps = PartPropsOf<Item, 'badge'>
export type SidebarMenuActionProps = PartPropsOf<Item, 'action'> & ButtonProps
export type SidebarSubmenuTriggerProps = PartPropsOf<Item, 'submenuTrigger'> & ButtonProps
export type SidebarSubmenuProps = PartPropsOf<Item, 'submenu'> & HiddenProps
