import type {
  SidebarCollapsedTo,
  SidebarDrawerOpenChangeEventDetails,
  SidebarOpenChangeEventDetails,
  SidebarSectionChangeEventDetails,
  SidebarSide,
  SidebarWidthChangeEventDetails,
} from '@hamur/ui-core'
import {
  createSidebarHandle,
  SidebarHandle,
  sidebarGroupPrimitive,
  sidebarGroupTags,
  sidebarMenuItemPrimitive,
  sidebarMenuItemTags,
  sidebarPrimitive,
  sidebarTags,
} from '@hamur/ui-dom/sidebar'
import { getSidebarPrehydrationScript } from '@hamur/ui-dom/sidebar-prehydration'
import { defineComponent, h } from 'vue'
import { usePrehydrationScript } from '../prehydration'
import { createBareParts, injectInstance } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'

export type { SidebarActions } from '@hamur/ui-dom/sidebar'
export { readSidebarStorage } from '@hamur/ui-core'

export type SidebarRootChangeEventDetails = SidebarOpenChangeEventDetails
export type SidebarRootChangeEventReason = SidebarOpenChangeEventDetails['reason']
export type SidebarRootDrawerChangeEventDetails = SidebarDrawerOpenChangeEventDetails
export type SidebarRootDrawerChangeEventReason = SidebarDrawerOpenChangeEventDetails['reason']
export type SidebarRootWidthChangeEventDetails = SidebarWidthChangeEventDetails
export type SidebarRootWidthChangeEventReason = SidebarWidthChangeEventDetails['reason']
export type SidebarGroupChangeEventDetails = SidebarSectionChangeEventDetails
export type SidebarMenuItemChangeEventDetails = SidebarSectionChangeEventDetails

export interface SidebarRootState {
  /** Whether the sidebar is expanded, or the drawer open in drawer mode. */
  open: boolean
  /** What the closed wide sidebar shows; `null` while expanded or in drawer mode. */
  collapsed: SidebarCollapsedTo | null
  /** Whether the sidebar is a drawer: the drawer query matches. */
  drawer: boolean
  /** The edge of the layout the sidebar is on. */
  side: SidebarSide
  /** Whether the resize handle is being dragged. */
  resizing: boolean
}
export interface SidebarGroupState {
  /** Whether the group shows its content. */
  open: boolean
  /** Whether the sidebar is the rail. */
  rail: boolean
}
export interface SidebarMenuItemState extends SidebarGroupState {
  /** Whether the item's button is the current page. */
  active: boolean
}
export interface SidebarMenuButtonState {
  active: boolean
  rail: boolean
}
export interface SidebarSubmenuState {
  open: boolean
  /** Whether the submenu is the rail's flyout. */
  flyout: boolean
}

const MISSING_ROOT =
  'Base UI: SidebarRootContext is missing. Sidebar parts must be placed within <Sidebar.Root>.'

/** A group or an item is given its sidebar's instance. */
const section: RootCapability = {
  props: {},
  before() {
    const sidebar = injectInstance(sidebarPrimitive)
    if (!sidebar) throw new Error(MISSING_ROOT)
    return () => ({ sidebar })
  },
  setup: () => ({ attrs: (attrs) => attrs, after: () => [] }),
}

/** The script in a component of its own: its `hydrating` flag flips once mounted. */
const PrehydrationScript = defineComponent({
  props: { script: { type: String, required: true } },
  setup: (props) => usePrehydrationScript(props.script),
})

/** The attributes the server's script and the first client render may disagree on. */
const allowMismatch = (options: object, attrs: Record<string, unknown>) =>
  getSidebarPrehydrationScript(options as never)
    ? new Proxy(attrs, {
        get: (target, name, receiver) =>
          name === 'data-allow-mismatch' ? 'style,attribute' : Reflect.get(target, name, receiver),
        has: (target, name) => name === 'data-allow-mismatch' || Reflect.has(target, name),
        ownKeys: (target) => [...new Set([...Reflect.ownKeys(target), 'data-allow-mismatch'])],
        getOwnPropertyDescriptor: (target, name) =>
          name === 'data-allow-mismatch'
            ? { value: 'style,attribute', enumerable: true, configurable: true, writable: true }
            : Reflect.getOwnPropertyDescriptor(target, name),
      })
    : attrs

/** With a local storage key, the prehydration script as the Root's last child (5.7). */
const root: RootCapability = {
  props: {},
  setup: (_instance, props) => ({
    attrs: (attrs) => allowMismatch(props, attrs),
    after: () => [],
    end: () => {
      const script = getSidebarPrehydrationScript(props as never)
      return script ? [h(PrehydrationScript, { script })] : []
    },
  }),
}

const scripted: PartLife = (part, _, attrs) => ({ attrs: allowMismatch(part.options, attrs) })
const lives = { trigger: scripted, panel: scripted, resizeHandle: scripted }
const parts = createBareParts(sidebarPrimitive, sidebarTags, root, lives)
const groupParts = createBareParts(sidebarGroupPrimitive, sidebarGroupTags, section)
const itemParts = createBareParts(sidebarMenuItemPrimitive, sidebarMenuItemTags, section)

/**
 * Groups all parts of the sidebar and sets `--sidebar-width` on its element. Inline beside the
 * content on wide screens (expanded, a rail of icons or hidden), a modal drawer under
 * `drawerQuery`. Renders a `<div>` element.
 */
export const SidebarRoot = parts.Root
/** A button that expands and collapses the sidebar, or opens the drawer. Renders a `<button>` element. */
export const SidebarTrigger = parts.Trigger
/** The sidebar itself: inline, `inert` while hidden; a modal dialog in drawer mode. Renders a `<div>` element. */
export const SidebarPanel = parts.Panel
/** A button that collapses the sidebar, or closes the drawer. Renders a `<button>` element. */
export const SidebarClose = parts.Close
/** The edge that resizes the sidebar, a separator valued in pixels. Renders a `<div>` element. */
export const SidebarResizeHandle = parts.ResizeHandle
/** An area at the edge of the screen that opens the drawer with a swipe. Renders a `<div>` element. */
export const SidebarSwipeArea = parts.SwipeArea
/** The top of the panel. Renders a `<div>` element. */
export const SidebarHeader = parts.Header
/** The scrolling middle of the panel. Renders a `<div>` element. */
export const SidebarContent = parts.Content
/** The bottom of the panel. Renders a `<div>` element. */
export const SidebarFooter = parts.Footer
/** A navigation landmark around menus. Renders a `<nav>` element. */
export const SidebarNav = parts.Nav
/** A list of items; `data-level` is its depth. Renders a `<ul>` element. */
export const SidebarMenu = parts.Menu
/** A group, named by its GroupLabel. Renders a `<div>` element. */
export const SidebarGroup = groupParts.Root
/** The name of the group. Renders a `<div>` element. */
export const SidebarGroupLabel = groupParts.Label
/** A button that shows and hides the group's content. Renders a `<button>` element. */
export const SidebarGroupTrigger = groupParts.Trigger
/** The items of the group. Renders a `<div>` element. */
export const SidebarGroupContent = groupParts.Content
/** A button for an action of the group. Renders a `<button>` element. */
export const SidebarGroupAction = groupParts.Action
/** One item of a menu. Renders an `<li>` element. */
export const SidebarMenuItem = itemParts.Root
/** The item's link; `aria-current="page"` while `active`. Renders an `<a>` element. */
export const SidebarMenuButton = itemParts.Button
/** The text of the item. Renders a `<span>` element. */
export const SidebarMenuLabel = itemParts.Label
/** A count or status of the item. Renders a `<span>` element. */
export const SidebarMenuBadge = itemParts.Badge
/** A button for an action of the item. Renders a `<button>` element. */
export const SidebarMenuAction = itemParts.Action
/** A button that shows and hides the item's Submenu. Renders a `<button>` element. */
export const SidebarSubmenuTrigger = itemParts.SubmenuTrigger
/** The nested items of the item; a flyout in the rail. Renders a `<div>` element. */
export const SidebarSubmenu = itemParts.Submenu

export { createSidebarHandle, SidebarHandle }

export const Sidebar: {
  Root: typeof SidebarRoot
  Trigger: typeof SidebarTrigger
  Panel: typeof SidebarPanel
  Close: typeof SidebarClose
  ResizeHandle: typeof SidebarResizeHandle
  SwipeArea: typeof SidebarSwipeArea
  Header: typeof SidebarHeader
  Content: typeof SidebarContent
  Footer: typeof SidebarFooter
  Nav: typeof SidebarNav
  Menu: typeof SidebarMenu
  Group: typeof SidebarGroup
  GroupLabel: typeof SidebarGroupLabel
  GroupTrigger: typeof SidebarGroupTrigger
  GroupContent: typeof SidebarGroupContent
  GroupAction: typeof SidebarGroupAction
  MenuItem: typeof SidebarMenuItem
  MenuButton: typeof SidebarMenuButton
  MenuLabel: typeof SidebarMenuLabel
  MenuBadge: typeof SidebarMenuBadge
  MenuAction: typeof SidebarMenuAction
  SubmenuTrigger: typeof SidebarSubmenuTrigger
  Submenu: typeof SidebarSubmenu
  createHandle: typeof createSidebarHandle
  Handle: typeof SidebarHandle
} = {
  Root: SidebarRoot,
  Trigger: SidebarTrigger,
  Panel: SidebarPanel,
  Close: SidebarClose,
  ResizeHandle: SidebarResizeHandle,
  SwipeArea: SidebarSwipeArea,
  Header: SidebarHeader,
  Content: SidebarContent,
  Footer: SidebarFooter,
  Nav: SidebarNav,
  Menu: SidebarMenu,
  Group: SidebarGroup,
  GroupLabel: SidebarGroupLabel,
  GroupTrigger: SidebarGroupTrigger,
  GroupContent: SidebarGroupContent,
  GroupAction: SidebarGroupAction,
  MenuItem: SidebarMenuItem,
  MenuButton: SidebarMenuButton,
  MenuLabel: SidebarMenuLabel,
  MenuBadge: SidebarMenuBadge,
  MenuAction: SidebarMenuAction,
  SubmenuTrigger: SidebarSubmenuTrigger,
  Submenu: SidebarSubmenu,
  createHandle: createSidebarHandle,
  Handle: SidebarHandle,
}
