import { setContext, untrack } from 'svelte'
import { createSubscriber } from 'svelte/reactivity'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { rovingCompositeList, rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import type { MenubarApi } from '@hamur/ui-dom/menubar'
import type { MenubarContextValue } from '@hamur/ui-dom/popups/menubar'
import {
  provideCompositeListContext,
  provideCompositeRootContext,
} from '../internals/composite.svelte'
import { useDirection } from '../internals/direction.svelte'
import { useSelect } from '../internals/primitive.svelte'
import { provideFloatingNode, provideFloatingTree } from '../internals/tree.svelte'
import { MenubarContextKey, resetMenuInstance } from '../menu/context.svelte'

type Props = Record<string | symbol, any>

/**
 * The direction and the root id, and what the menus inside read: the Menubar's context (reactive
 * over the options and state), its floating tree and node, and the roving group as their composite.
 */
export function useMenubarRoot(
  instance: AnyInstance,
  uid: string,
  _options: () => Props,
  restProps: () => Props,
) {
  const api = instance.api as MenubarApi
  const direction = useDirection()
  const write = () => {
    const rtl = direction.value === 'rtl'
    const id = (restProps().id as string | undefined) ?? `base-ui-${uid}`
    untrack(() => {
      api.setRtl(rtl)
      api.setRootId(id)
    })
  }
  write()
  $effect.pre(write)

  const live = api.context
  const modal = useSelect(instance, (_, options) => options.modal as boolean)
  const disabled = useSelect(instance, (_, options) => options.disabled as boolean)
  const orientation = useSelect(instance, (_, options) => options.orientation)
  const hasSubmenuOpen = useSelect(instance, (state) => state.hasSubmenuOpen as boolean)
  const rootId = useSelect(instance, (state) => state.rootId as string | undefined)
  const context: MenubarContextValue = {
    get modal() {
      return modal.value
    },
    get disabled() {
      return disabled.value
    },
    get orientation() {
      return orientation.value
    },
    get hasSubmenuOpen() {
      return hasSubmenuOpen.value
    },
    setHasSubmenuOpen: live.setHasSubmenuOpen,
    get contentElement() {
      return live.contentElement
    },
    setContentElement: live.setContentElement,
    allowMouseUpTriggerRef: live.allowMouseUpTriggerRef,
    get rootId() {
      return rootId.value
    },
  }
  setContext(MenubarContextKey, context)
  // A menu around the menubar is not the parent of its menus.
  resetMenuInstance()
  provideFloatingTree(api.tree)
  provideFloatingNode(() => api.nodeId)

  const { roving } = api
  const subscribe = createSubscriber((update) => roving.subscribe(update))
  provideCompositeRootContext({
    ...rovingCompositeRoot(roving, 0),
    get highlightedIndex() {
      subscribe()
      return roving.highlightedIndex
    },
  } as never)
  provideCompositeListContext(rovingCompositeList(roving))
  return restProps
}
