import type { PopoverRuntime } from '@hamur/ui-dom/popups/popoverRuntime'
import { popoverPrimitive } from '@hamur/ui-dom/popover'
import { instanceContext, useSelect } from '../internals/primitive'
import { useContext } from 'solid-js'

export interface PopoverChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

/** The root as the components composing Popover's parts read it (Date Picker, Cascader, ...). */
export interface PopoverStore<Payload = unknown> {
  readonly '~payload'?: Payload
  use<T>(key: 'open'): () => T
  select(key: string): any
  setOpen: PopoverRuntime['setOpen']
  readonly context: PopoverRuntime['store']['context']
}

const openOf = (state: { open: boolean }) => state.open
const adapters = new WeakMap<object, PopoverStore<any>>()

export function usePopoverRootContext(): PopoverStore<any>
export function usePopoverRootContext(optional: true): PopoverStore<any> | undefined
export function usePopoverRootContext(optional?: boolean) {
  const instance = useContext(instanceContext(popoverPrimitive))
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
      use: (() => useSelect(instance, openOf)) as never,
      select: (key) => api().store.select(key),
      setOpen: (open, details) => api().setOpen(open, details),
      get context() {
        return api().store.context
      },
    }
    adapters.set(instance, adapter)
  }
  return adapter
}
