'use client'
import * as React from 'react'
import { selectPrimitive } from '@hamur/ui-dom/select'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { instanceContext } from '../../internals/primitive'
import type { SelectStore, SelectStoreState } from '../store'

const adapters = new WeakMap<AnyInstance, SelectStore>()

function stateOf(instance: AnyInstance, view = instance): SelectStoreState {
  const options = view.options as Record<string, any>
  return {
    id: options.id,
    modal: options.modal ?? true,
    disabled: Boolean(options.disabled),
    open: Boolean((view.state as { open?: boolean }).open),
  }
}

/** The root as a reader outside the parts sees it: its state, `setOpen` and the store's context. */
export function useSelectRootContext(): SelectStore {
  const instance = React.useContext(instanceContext(selectPrimitive))
  if (!instance) {
    throw new Error(
      'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
    )
  }
  let adapter = adapters.get(instance)
  if (!adapter) {
    const api = () => instance.api as unknown as SelectRuntime
    adapter = {
      get state() {
        return stateOf(instance)
      },
      subscribe(listener) {
        let first = true
        return instance.watch((tracker) => {
          const state = stateOf(instance, instance.view(tracker) as never)
          if (first) first = false
          else listener(state)
        })
      },
      setOpen: (open, details) => api().store.setOpen(open, details),
      get context() {
        return api().store.context
      },
    }
    adapters.set(instance, adapter)
  }
  return adapter
}
