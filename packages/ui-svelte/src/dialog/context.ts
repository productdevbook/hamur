import { createSubscriber } from 'svelte/reactivity'
import { dialogPrimitive } from '@hamur/ui-dom/dialog'
import type { DialogRuntime } from '@hamur/ui-dom/dialog'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useInstance } from '../internals/primitive.svelte'

/** The root as upstream's tests read it (`read`, `select`, `context`), over the instance's store. */
const adapters = new WeakMap<AnyInstance, any>()

function adapterOf(instance: AnyInstance) {
  let adapter = adapters.get(instance)
  if (!adapter) {
    const store = () => (instance.api as DialogRuntime).store
    const subscribe = createSubscriber((update) => store().subscribe(update))
    adapter = {
      read(key: string, ...args: unknown[]) {
        subscribe()
        return args.length || !(key in store().state)
          ? store().select(key as never, ...args)
          : store().state[key as never]
      },
      select: (key: string, ...args: unknown[]) => store().select(key as never, ...args),
      get context() {
        return store().context
      },
    }
    adapters.set(instance, adapter)
  }
  return adapter
}

/** The root of the nearest Dialog, AlertDialog, Drawer or Floating Panel (the `dialog` family). */
export function useDialogRootContext(optional?: false): any
export function useDialogRootContext(optional: true): any
export function useDialogRootContext(optional?: boolean) {
  const instance = useInstance(dialogPrimitive.name)
  if (instance) return adapterOf(instance)
  if (optional) return undefined
  throw new Error(
    'Base UI: DialogRootContext is missing. Dialog parts must be placed within <Dialog.Root>.',
  )
}
