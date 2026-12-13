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
import { instanceOf, provideInstance } from '../internals/composite'
import { defineParts } from '../internals/primitive'
import { tagRole } from '../internals/text'

export { readSidebarStorage } from '@hamur/ui-core'

// The root is defined first: a group or an item reads its sidebar's instance when it upgrades.
const root = defineParts(sidebarPrimitive, sidebarTags, {
  parts: {
    root: {
      bind: (_, instance, { host }) => provideInstance(host, instance),
      // `drawerOpen` has no default, so no controlled key dispatches its change: the root does.
      options: (host: HTMLElement) => ({
        onDrawerOpenChange: (open: boolean, details: unknown) => {
          ;(
            host as { onDrawerOpenChange?: (open: boolean, details: unknown) => void }
          ).onDrawerOpenChange?.(open, details)
          host.dispatchEvent(
            new CustomEvent('draweropenchange', {
              detail: { value: open, details },
              composed: true,
            }),
          )
        },
      }),
    },
    nav: tagRole('navigation'),
    menu: tagRole('list'),
  },
})
const section = { options: (host: HTMLElement) => ({ sidebar: instanceOf(host, 'sidebar') }) }
const group = defineParts(sidebarGroupPrimitive, sidebarGroupTags, { parts: { root: section } })
/** The link inside the MenuButton, also through another part's wrapper (a Tooltip's Trigger). */
const linkOf = (host: HTMLElement) => {
  let at = host.firstElementChild
  while (at?.localName.startsWith('hamur-')) at = at.firstElementChild
  return (at as HTMLElement | null) ?? null
}
const item = defineParts(sidebarMenuItemPrimitive, sidebarMenuItemTags, {
  parts: { root: { ...section, ...tagRole('listitem') }, button: { target: linkOf } },
})

type ElementClass = { new (): HTMLElement; prototype: HTMLElement }

/** The app's side panel, inline or a drawer: `<hamur-sidebar>` and its parts. */
export const Sidebar: Record<
  | 'Root'
  | 'Trigger'
  | 'Panel'
  | 'Close'
  | 'ResizeHandle'
  | 'SwipeArea'
  | 'Header'
  | 'Content'
  | 'Footer'
  | 'Nav'
  | 'Menu'
  | 'Group'
  | 'GroupLabel'
  | 'GroupTrigger'
  | 'GroupContent'
  | 'GroupAction'
  | 'MenuItem'
  | 'MenuButton'
  | 'MenuLabel'
  | 'MenuBadge'
  | 'MenuAction'
  | 'SubmenuTrigger'
  | 'Submenu',
  ElementClass
> & { createHandle: typeof createSidebarHandle; Handle: typeof SidebarHandle } = {
  Root: root.Root,
  Trigger: root.Trigger,
  Panel: root.Panel,
  Close: root.Close,
  ResizeHandle: root.ResizeHandle,
  SwipeArea: root.SwipeArea,
  Header: root.Header,
  Content: root.Content,
  Footer: root.Footer,
  Nav: root.Nav,
  Menu: root.Menu,
  Group: group.Root,
  GroupLabel: group.Label,
  GroupTrigger: group.Trigger,
  GroupContent: group.Content,
  GroupAction: group.Action,
  MenuItem: item.Root,
  MenuButton: item.Button,
  MenuLabel: item.Label,
  MenuBadge: item.Badge,
  MenuAction: item.Action,
  SubmenuTrigger: item.SubmenuTrigger,
  Submenu: item.Submenu,
  createHandle: createSidebarHandle,
  Handle: SidebarHandle,
}
