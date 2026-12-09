import { inject, signal, untracked } from '@angular/core'
import type { InjectionToken, Provider } from '@angular/core'
import { menubarPrimitive } from '@hamur/ui-dom/menubar'
import type { MenubarApi } from '@hamur/ui-dom/menubar'
import { rovingCompositeList } from '@hamur/ui-dom/roving-focus'
import { COMPOSITE_LIST, COMPOSITE_ROOT, rovingSignalRoot } from '../internals/composite'
import { injectDirection } from '../internals/direction'
import { createBaseUiId } from '../internals/ids'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { FLOATING_NODE, FLOATING_TREE } from '../internals/tree'
import { MENUBAR } from '../menu/context'

const rootOf = () => inject(tokenOf(menubarPrimitive))
const apiOf = () => instanceOf(rootOf()).api as MenubarApi

const provide = <T>(token: InjectionToken<T>, make: (api: MenubarApi) => T): Provider => ({
  provide: token,
  useFactory: () => make(apiOf()),
})

/** What the menus below the menubar read: the primitive's context with the open flag and options as signals. */
export const provideMenubarContext: Provider = {
  provide: MENUBAR,
  useFactory: () => {
    const root = rootOf()
    const { context, tree } = apiOf()
    const open = derived(root, (instance, tracker) => instance.view(tracker).state.hasSubmenuOpen)
    const tracked = (key: 'modal' | 'disabled' | 'orientation') => ({
      get: () => (root.options?.(), context[key]),
    })
    return Object.create(context, {
      tree: { value: tree },
      hasSubmenuOpen: { get: () => open().value },
      modal: tracked('modal'),
      disabled: tracked('disabled'),
      orientation: tracked('orientation'),
    })
  },
}

export const provideMenubarTree = provide(FLOATING_TREE, (api) => signal(api.tree).asReadonly())
export const provideMenubarNode = provide(FLOATING_NODE, (api) => ({ id: api.nodeId }))
export const provideMenubarList = provide(COMPOSITE_LIST, (api) => rovingCompositeList(api.roving))
export const provideMenubarComposite = provide(COMPOSITE_ROOT, (api) =>
  rovingSignalRoot(api.roving),
)

export const injectMenubarContextValue = () => inject(MENUBAR)
export const injectMenubarTree = () => apiOf().tree

/** The direction and the id the menus' popups name: the author's `id`, else a generated one. */
export function injectMenubarRoot(owner: { id(): string | undefined }): PartHooks {
  const root = injectRoot(menubarPrimitive)
  const direction = injectDirection()
  const generated = createBaseUiId()
  return {
    root,
    late: true,
    props() {
      const rtl = direction() === 'rtl'
      const id = owner.id() ?? generated
      untracked(() => {
        const api = instanceOf(root).api as MenubarApi
        api.setRtl(rtl)
        api.setRootId(id)
      })
      return {}
    },
  }
}
