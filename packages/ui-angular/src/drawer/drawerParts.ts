import { DestroyRef, inject } from '@angular/core'
import type { OutputEmitterRef } from '@angular/core'
import { drawerProviderPrimitive } from '@hamur/ui-dom/drawer'
import { createRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** A drawer reports to the nearest `DrawerProvider`'s instance, and its snap point change carries `snapPoint`. */
export function injectDrawerRoot(owner: {
  snapPointChange: OutputEmitterRef<{ snapPoint: unknown; details: unknown }>
}): PartHooks {
  const provider = inject(tokenOf(drawerProviderPrimitive), { optional: true })
  return {
    options: () => ({
      provider: provider ? instanceOf(provider) : null,
      onSnapPointChange: (snapPoint: unknown, details: unknown) =>
        owner.snapPointChange.emit({ snapPoint, details }),
    }),
  }
}

/** Outside a provider an indent reads an instance no drawer reports to: always inactive. */
export function injectDrawerIndent(_owner: object): PartHooks {
  const enclosing = inject(tokenOf(drawerProviderPrimitive), { optional: true })
  const root = enclosing ?? createRoot(drawerProviderPrimitive, 'detached')
  if (!enclosing) inject(DestroyRef).onDestroy(() => root.instance?.destroy())
  return { root }
}
