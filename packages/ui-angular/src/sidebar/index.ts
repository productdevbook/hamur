import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarGroupTrigger,
} from './group'
import {
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuLabel,
  SidebarSubmenu,
  SidebarSubmenuTrigger,
} from './menu-item'
import {
  SidebarClose,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarNav,
  SidebarPanel,
  SidebarResizeHandle,
  SidebarRoot,
  SidebarSwipeArea,
  SidebarTrigger,
} from './parts'

export {
  SidebarClose,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarGroupTrigger,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuLabel,
  SidebarNav,
  SidebarPanel,
  SidebarResizeHandle,
  SidebarRoot,
  SidebarSubmenu,
  SidebarSubmenuTrigger,
  SidebarSwipeArea,
  SidebarTrigger,
}
export type * from './parts'
export type * from './group'
export type * from './menu-item'
export type { SidebarActions } from '@hamur/ui-dom/sidebar'
export { createSidebarHandle, SidebarHandle } from '@hamur/ui-dom/sidebar'
export { readSidebarStorage } from '@hamur/ui-core'

/** Every part of the sidebar, for `imports: [Sidebar]`. */
export const Sidebar = [
  SidebarRoot,
  SidebarTrigger,
  SidebarPanel,
  SidebarClose,
  SidebarResizeHandle,
  SidebarSwipeArea,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarNav,
  SidebarMenu,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupTrigger,
  SidebarGroupContent,
  SidebarGroupAction,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuLabel,
  SidebarMenuBadge,
  SidebarMenuAction,
  SidebarSubmenuTrigger,
  SidebarSubmenu,
] as const
