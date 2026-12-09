import { DestroyRef, ElementRef, afterNextRender, effect, inject, untracked } from '@angular/core'
import type { Provider, Type } from '@angular/core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { createViewportHost } from '@hamur/ui-dom/popups/viewportHost'
import { POPUP_POSITIONER, scopes } from './primitive-popup'
import { derived, popupCapability, tokenOf } from './primitive'
import type { PartHooks } from './primitive'
import { FLOATING_NODE, injectFloatingTree, useFloatingNodeId } from './tree'

export const providePopupPositioner = (self: () => Type<object>): Provider[] => [
  {
    provide: FLOATING_NODE,
    useFactory: () =>
      scopes.get(inject(self()))!.node ?? inject(FLOATING_NODE, { optional: true, skipSelf: true }),
  },
  { provide: POPUP_POSITIONER, useValue: true },
]

export const anchoredKit = {
  positioner(owner: object, hooks: PartHooks, primitive: Primitive) {
    const parent = inject(FLOATING_NODE, { optional: true, skipSelf: true })
    const tree = popupCapability(primitive).tree === false ? undefined : injectFloatingTree()
    const id = hooks.props ? undefined : tree && useFloatingNodeId(() => tree())
    scopes.set(owner, { node: id ? { id } : undefined })
    const props = hooks.props ?? (() => ({ nodeId: id, parentId: parent?.id || null }))
    Object.assign(hooks, { props })
  },
  within(component: string) {
    if (!inject(POPUP_POSITIONER, { optional: true })) {
      throw new Error(
        `Base UI: ${component}PositionerContext is missing. ` +
          `${component}Positioner parts must be placed within <${component}.Positioner>.`,
      )
    }
  },
  viewport(primitive: Primitive) {
    const root = inject(tokenOf(primitive))
    const view = derived(root, (instance, tracker) => {
      const { viewportKey, viewportStarting } = instance.view(tracker).state
      return { key: viewportKey, starting: viewportStarting }
    })
    const host = createViewportHost(
      inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
      untracked(view).value.key,
    )
    const destroy = inject(DestroyRef)
    afterNextRender(() => destroy.onDestroy(host.connect()))
    effect(() => {
      const { key, starting } = view().value
      untracked(() => host.update(key, starting))
    })
  },
}
