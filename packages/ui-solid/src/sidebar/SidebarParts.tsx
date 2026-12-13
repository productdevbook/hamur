import type {
  SidebarCollapsedTo,
  SidebarDrawerOpenChangeEventDetails,
  SidebarOpenChangeEventDetails,
  SidebarSectionChangeEventDetails,
  SidebarSide,
  SidebarWidthChangeEventDetails,
} from '@hamur/ui-core'
import {
  sidebarGroupPrimitive,
  sidebarGroupTags,
  sidebarMenuItemPrimitive,
  sidebarMenuItemTags,
  sidebarPrimitive,
  sidebarTags,
} from '@hamur/ui-dom/sidebar'
import { getSidebarPrehydrationScript } from '@hamur/ui-dom/sidebar-prehydration'
import { merge, untrack } from 'solid-js'
import { useCSPContext } from '../csp-provider'
import { followedBy } from '../internals/children'
import { useIsHydrating } from '../internals/hydration'
import { createParts, useRootInstance } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const sectionOf = () => {
  const sidebar = useRootInstance(sidebarPrimitive, 'Sidebar')
  return () => ({ sidebar })
}

/**
 * The parts of the sidebar: the Root and its parts, a Group's, a MenuItem's. A group or an item
 * reads the Root it is placed within.
 */
/** With a local storage key, the prehydration script as the Root's last child (5.7). */
const sidebarRoot: RootCapability = (_instance, options, props) => {
  const csp = useCSPContext()
  const hydrating = useIsHydrating()
  const script = untrack(() => {
    const source = getSidebarPrehydrationScript(options as never)
    return source && hydrating() ? <script nonce={csp().nonce} innerHTML={source} /> : null
  })
  if (!script) return { props }
  return {
    props: merge(props, {
      get children() {
        return followedBy(props.children, script)
      },
    }),
  }
}

export const sidebarParts = createParts(sidebarPrimitive, sidebarTags, sidebarRoot)
export const sidebarGroupParts = createParts(
  sidebarGroupPrimitive,
  sidebarGroupTags,
  undefined,
  sectionOf,
)
export const sidebarMenuItemParts = createParts(
  sidebarMenuItemPrimitive,
  sidebarMenuItemTags,
  undefined,
  sectionOf,
)

export type SidebarRootChangeEventDetails = SidebarOpenChangeEventDetails
export type SidebarRootDrawerChangeEventDetails = SidebarDrawerOpenChangeEventDetails
export type SidebarRootWidthChangeEventDetails = SidebarWidthChangeEventDetails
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
export interface SidebarSubmenuState {
  open: boolean
  /** Whether the submenu is the rail's flyout. */
  flyout: boolean
}
