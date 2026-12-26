import { defineComponent } from 'vue'
import { contextMenuPrimitive, contextMenuTags } from '@hamur/ui-dom/menu-base'
import type { ContextMenuRootContextValue } from '@hamur/ui-dom/popups/contextMenu'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { PartLife } from '../primitive'
import type { MenuChangeEventDetails } from '../menu'
import {
  MenuArrow,
  MenuBackdrop,
  MenuCheckboxItem,
  MenuCheckboxItemIndicator,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuSeparator,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
  rootExtra,
  menuLives,
  menuRootProps,
  menuStandalone,
  rootSetup,
} from '../menu'

export type { ContextMenuRootContextValue }

const contextTriggerLife: PartLife = (instance) => {
  if (instance.primitive !== contextMenuPrimitive) {
    throw new Error(
      'Base UI: ContextMenuRootContext is missing. ContextMenu parts must be placed within <ContextMenu.Root>.',
    )
  }
}

const parts = anchoredPopupParts(
  contextMenuPrimitive,
  contextMenuTags,
  'ContextMenu',
  {},
  {
    root: rootExtra('context-menu'),
    capability: {
      props: {},
      outside:
        'Base UI: ContextMenuRootContext is missing. ContextMenu parts must be placed within <ContextMenu.Root>.',
      setup: () => ({ attrs: (attrs) => attrs, after: () => [] }),
    },
    lives: { ...menuLives, trigger: contextTriggerLife },
    standalone: menuStandalone,
  },
)

/**
 * A component that creates a context menu activated by right clicking or long pressing.
 * Doesn't render its own HTML element. Takes the props of `Menu.Root` except the trigger ones.
 */
const {
  handle: _handle,
  triggerId: _triggerId,
  defaultTriggerId: _defaultTriggerId,
  modal: _modal,
  closeParentOnEsc: _closeParentOnEsc,
  ...contextMenuRootProps
} = menuRootProps
export const ContextMenuRoot = /* @__PURE__ */ defineComponent({
  name: 'ContextMenuRoot',
  inheritAttrs: false,
  props: contextMenuRootProps,
  emits: {
    'update:open': (_open: boolean) => true,
    openChange: (_open: boolean, _details: MenuChangeEventDetails) => true,
    openChangeComplete: (_open: boolean) => true,
  },
  setup: rootSetup(() => parts.Root),
})

/** An area that opens the menu on right click or long press. Renders a `<div>` element. */
export const ContextMenuTrigger = parts.Trigger

export const ContextMenu = {
  Root: ContextMenuRoot,
  Trigger: ContextMenuTrigger,
  Backdrop: MenuBackdrop,
  Portal: MenuPortal,
  Positioner: MenuPositioner,
  Popup: MenuPopup,
  Arrow: MenuArrow,
  Group: MenuGroup,
  GroupLabel: MenuGroupLabel,
  Item: MenuItem,
  CheckboxItem: MenuCheckboxItem,
  CheckboxItemIndicator: MenuCheckboxItemIndicator,
  LinkItem: MenuLinkItem,
  RadioGroup: MenuRadioGroup,
  RadioItem: MenuRadioItem,
  RadioItemIndicator: MenuRadioItemIndicator,
  SubmenuRoot: MenuSubmenuRoot,
  SubmenuTrigger: MenuSubmenuTrigger,
  Separator: MenuSeparator,
}
