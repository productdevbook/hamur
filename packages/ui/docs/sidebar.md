# Sidebar

A side panel that collapses to a rail or hides on wide screens and opens as a drawer on small ones.

## Usage

Wrap the page in `SidebarProvider`, with a `Sidebar` and a `SidebarInset` for the main content. Fill the sidebar with `SidebarHeader`, `SidebarContent`, `SidebarFooter` and a `SidebarNav` of `SidebarGroup`s and `SidebarMenu` items; a `SidebarMenuButton` with a `tooltip` shows it while the sidebar is collapsed to icons, and `isActive` marks the current page. `SidebarGroupTrigger` collapses a group, `SidebarMenuSub` nests a list under an item, and `SidebarSubmenu` with `SidebarSubmenuTrigger` opens a submenu (a flyout beside the rail). `SidebarTrigger` and `SidebarRail` toggle the sidebar.

The provider is the headless [Sidebar](/docs/sidebar) Root and `Sidebar` is its Panel. `side` is `left` or `right` (or `start` and `end`) and `collapsible` is `offcanvas` (hidden when closed) or `icon` (a rail of icons) on the provider; `variant` is `sidebar`, `floating` or `inset` on `Sidebar`, and `collapsible="none"` makes it a plain column. `defaultOpen`, or `open` with `onOpenChange`, set the state on wide screens; `drawerOpen` does for the drawer, which is on below 768px (`drawerQuery`). `shortcut` is `Mod+B` (`null` turns it off), `storageKey` keeps the state in a cookie or local storage, and `width`, `defaultWidth`, `minWidth` and `maxWidth` size it. Before hydration the sidebar is hidden under 768px; with `drawerQuery={null}` or another query, override that with `class` on `Sidebar`.

Put `<SidebarResizeHandle />` inside `Sidebar` to resize the panel. Put `<SidebarSwipeArea />` beside the panel inside `SidebarProvider` to open it from the edge on mobile.

## Examples

| Example | Shows                                                                |
| ------- | -------------------------------------------------------------------- |
| Default | A sidebar collapsing to icons, with tooltips, a sub-menu and a rail. |

## Notes

`useSidebar` returns `state` (`expanded` or `collapsed`), `open` (wide screens), `openMobile` (the drawer) and `isMobile`; there is no `setOpen` or `toggleSidebar`: control the provider with `open` and `onOpenChange`, or render any element as `SidebarTrigger` with `render`. `SidebarRail` collapses an open sidebar; an `offcanvas` sidebar that is closed is out of reach (`inert`), so open it again with `SidebarTrigger` or the shortcut. The parts the sidebar's arrow keys, focus and flyouts find by `data-slot` keep the headless slots (`sidebar-panel`, `sidebar-menu-item`, `sidebar-menu-item-button`, `sidebar-menu-item-action`, and so on), and carry shadcn's name in `data-sidebar`. `SidebarMenuSkeleton`'s width is `--skeleton-width` (70% unless set in `style`) instead of a random one. base-vega's provider has no `TooltipProvider` and neither does this one: wrap the app in the Tooltip item's `TooltipProvider` for its delay.

Angular: a host directive cannot map an input, so `SidebarProvider` takes the Root's own `side` (`start` or `end`) and `collapsedTo` (`rail`, the default, or `hidden` for `offcanvas`) where the other frameworks take `side` and `collapsible`. `SidebarTrigger` is the button itself (`<button uiSidebarTrigger>`), named by visually hidden text.

### From 0.1

0.2 is built on the headless Sidebar: the Collapsible, the Sheet's Dialog, the media query and the module-level handle are gone, and so is the Sheet item from the dependencies.

- `side` and `collapsible` moved from `Sidebar` to `SidebarProvider`. `Sidebar` keeps `variant` and `collapsible="none"`.
- `useSidebar()` adds `openMobile`. `data-state` and `data-collapsible` on the sidebar are `data-closed` and `data-collapsed` (`rail` or `hidden`, absent while expanded); the sidebar's own element is `data-slot="sidebar-panel"` (`sidebar` only for `collapsible="none"`).
- The mobile sheet is the Panel as a drawer: no `data-mobile`, no sheet title, and `SidebarTrigger` names itself with `aria-label="Toggle Sidebar"` instead of hidden text. `SidebarMenuBadge` is a `span`.
- `data-slot` of `SidebarMenuButton`, `SidebarMenuAction`, `SidebarMenuItem` (and the sub-menu items and buttons) is the headless one; select by `data-sidebar` (`menu-button`, `menu-action`) instead.
- ⌘B and the cookie are now the Root's `shortcut` and `storageKey`; an app that wrote its own can drop it.
- New: `SidebarNav`, `SidebarGroupTrigger`, `SidebarSubmenu` and `SidebarSubmenuTrigger`.
