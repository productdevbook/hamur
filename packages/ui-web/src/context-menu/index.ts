import { contextMenuPrimitive, contextMenuTags } from '@hamur/ui-dom/menu-base'
import { menuHooks, menuRenderer, SUBMENU_ROOT } from '../menu/parts'
import { definePopup } from '../internals/popup'

/** An area that opens a menu on right click or long press: `<hamur-context-menu>` and its parts. */
export const ContextMenu = definePopup(contextMenuPrimitive, contextMenuTags, {
  renderer: menuRenderer('context-menu'),
  roots: [SUBMENU_ROOT],
  parts: menuHooks,
})
