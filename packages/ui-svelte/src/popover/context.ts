import { createSubscriber } from 'svelte/reactivity'
import { popoverPrimitive } from '@hamur/ui-dom/popover'
import type { PopoverRuntime } from '@hamur/ui-dom/popups/popoverRuntime'
import type { Readable } from '../internals/effects.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'

export type { PopoverChangeEventDetails } from './types'

/** The root as the components composing Popover's parts read it (Date Picker, Cascader, ...). */
export interface PopoverStore<Payload = unknown> {
  use(key: 'open'): Readable<boolean>
  use(key: string): Readable<any>
  select(key: string, ...args: unknown[]): any
  setOpen: PopoverRuntime['setOpen']
  readonly context: PopoverRuntime['store']['context']
  readonly '~payload'?: Payload
}

const adapters = new WeakMap<AnyInstance, PopoverStore<any>>()

export function usePopoverRootContext(optional?: false): PopoverStore<any>
export function usePopoverRootContext(optional: true): PopoverStore<any> | undefined
export function usePopoverRootContext(optional?: boolean) {
  const instance = useInstance(popoverPrimitive.name)
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: PopoverRootContext is missing. Popover parts must be placed within <Popover.Root>.',
    )
  }
  let adapter = adapters.get(instance)
  if (!adapter) {
    const api = () => instance.api as PopoverRuntime
    adapter = {
      use(key: string) {
        if (key === 'open') return useSelect(instance, (state) => state.open)
        const subscribe = createSubscriber((update) => api().store.subscribe(update))
        return {
          get value() {
            subscribe()
            return (api().store.state as Record<string, unknown>)[key]
          },
        }
      },
      select: (key, ...args) => api().store.select(key, ...args),
      setOpen: (open, details) => api().setOpen(open, details),
      get context() {
        return api().store.context
      },
    } as PopoverStore<any>
    adapters.set(instance, adapter)
  }
  return adapter
}
