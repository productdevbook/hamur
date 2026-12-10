import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { breadcrumbPrimitive } from '@hamur/ui-dom/breadcrumb'
import { detachedInstance, provideInstance, useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

const detached = new WeakSet<AnyInstance>()

/** The Root's instance: the Collection reads the Root's labels, so it needs a real Root. */
export function useBreadcrumbInstance() {
  const instance = useInstance('breadcrumb')
  if (!instance || detached.has(instance)) {
    throw new Error(
      'Base UI: BreadcrumbRootContext is missing. Breadcrumb parts must be placed within <Breadcrumb.Root>.',
    )
  }
  return instance
}

/** A part outside a Root renders as it always did, on an instance of its own that its children share. */
export function useBreadcrumbPart(slotProps: () => Props, restProps: () => Props) {
  if (!useInstance('breadcrumb')) {
    const instance = detachedInstance(breadcrumbPrimitive)
    detached.add(instance)
    provideInstance(instance)
  }
  return { slot: slotProps, rest: restProps }
}
