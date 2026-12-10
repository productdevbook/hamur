import { h, inject, onScopeDispose, provide, shallowRef, useId } from 'vue'
import { menubarPrimitive, menubarTags } from '@hamur/ui-dom/menubar'
import type { MenubarApi } from '@hamur/ui-dom/menubar'
import { rovingCompositeList, rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import { MENUBAR_ERROR } from '@hamur/ui-dom/popups/menubar'
import type {
  MenubarContextValue,
  MenubarOrientation,
  MenubarState,
} from '@hamur/ui-dom/popups/menubar'
import { CompositeListKey, CompositeRootKey } from '../composite'
import { useDirection } from '../direction'
import { createParts, useOption } from '../primitive'
import type { RootCapability } from '../primitive'
import { FloatingNode, provideFloatingTree } from '../tree'
import { MenubarContextKey } from '../menu'

export type { MenubarContextValue, MenubarState }

/** The nearest `Menubar`'s context. Throws outside one unless `optional` is set. */
export function useMenubarContext(optional?: false): MenubarContextValue
export function useMenubarContext(optional: true): MenubarContextValue | undefined
export function useMenubarContext(optional?: boolean) {
  const context = inject(MenubarContextKey, undefined) as MenubarContextValue | undefined
  if (context === undefined && !optional) {
    throw new Error(MENUBAR_ERROR)
  }
  return context
}

const selectFlags = (
  state: { hasSubmenuOpen: boolean; rootId: string | undefined },
  options: { modal: boolean; disabled: boolean; orientation: MenubarOrientation },
) => ({
  modal: options.modal,
  disabled: options.disabled,
  orientation: options.orientation,
  hasSubmenuOpen: state.hasSubmenuOpen,
  rootId: state.rootId,
})

/**
 * The direction and the root's id, and what the menus and their triggers read: the menubar's
 * context, its floating tree and node, and its roving focus as the composite root and list.
 * Items bind once the page has them, so the root binds after its children.
 */
const menubarRoot: RootCapability = {
  props: {},
  late: true,
  setup(instance, _props, attrs) {
    const direction = useDirection()
    const api = instance.api as MenubarApi
    const { roving } = api
    const generated = `base-ui-${useId()}`
    const flags = useOption(instance, selectFlags)
    const index = shallowRef(roving.highlightedIndex)
    onScopeDispose(roving.subscribe(() => (index.value = roving.highlightedIndex)))
    const { context: live } = api
    const context: MenubarContextValue = {
      get modal() {
        return flags.value.modal
      },
      get disabled() {
        return flags.value.disabled
      },
      get orientation() {
        return flags.value.orientation
      },
      get hasSubmenuOpen() {
        return flags.value.hasSubmenuOpen
      },
      setHasSubmenuOpen: live.setHasSubmenuOpen,
      get contentElement() {
        return live.contentElement
      },
      setContentElement: live.setContentElement,
      allowMouseUpTriggerRef: live.allowMouseUpTriggerRef,
      get rootId() {
        return flags.value.rootId
      },
    }
    provide(MenubarContextKey, context)
    provideFloatingTree(api.tree)
    provide(CompositeRootKey, {
      ...rovingCompositeRoot(roving, 0),
      get highlightedIndex() {
        return index.value
      },
    })
    provide(CompositeListKey, rovingCompositeList(roving))
    return {
      attrs(rest) {
        api.setRtl(direction.value === 'rtl')
        api.setRootId((attrs.id as string | undefined) ?? generated)
        return rest
      },
      // The default slot takes the state itself, as it always has.
      wrap: (children) => (slot) => [
        h(FloatingNode, { id: api.nodeId }, () => children?.(slot.state) ?? []),
      ],
      after: () => [],
    }
  },
}

const parts = createParts(menubarPrimitive, menubarTags, menubarRoot)

/**
 * The container for menus.
 * Renders a `<div>` element.
 */
export const Menubar = parts.Root
