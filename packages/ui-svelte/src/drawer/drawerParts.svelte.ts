import { drawerProviderPrimitive } from '@hamur/ui-dom/drawer'
import { detachedInstance, provideInstance, useInstance } from '../internals/primitive.svelte'

type Props = Record<string, any>

/** A swipe area is keyed by its `id`, else by its own generated one. */
export function useDrawerSwipeArea(slotProps: () => Props, restProps: () => Props, uid: string) {
  return {
    slot: () => ({ ...slotProps(), key: restProps().id ?? `base-ui-${uid}` }),
    rest: restProps,
  }
}

/** Outside a provider an indent reads an instance no drawer reports to: always inactive. */
export function useDrawerIndent(slotProps: () => Props, restProps: () => Props) {
  if (!useInstance(drawerProviderPrimitive.name)) {
    provideInstance(detachedInstance(drawerProviderPrimitive))
  }
  return { slot: slotProps, rest: restProps }
}
