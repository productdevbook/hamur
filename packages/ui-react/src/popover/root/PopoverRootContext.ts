'use client'
import * as React from 'react'
import { popoverPrimitive } from '@hamur/ui-dom/popover'
import type { PopoverRuntime } from '@hamur/ui-dom/popups/popoverRuntime'
import { instanceContext, useSelect } from '../../internals/primitive'

/** The root as the components composing Popover's parts read it (Date Picker, Cascader, ...). */
export interface PopoverRootContext {
  useState(key: 'open'): boolean
  select(key: string): any
  setOpen: PopoverRuntime['setOpen']
  readonly context: PopoverRuntime['store']['context']
}

const openOf = (state: { open: boolean }) => state.open
const adapters = new WeakMap<object, PopoverRootContext>()

export function usePopoverRootContext(optional?: false): PopoverRootContext
export function usePopoverRootContext(optional: true): PopoverRootContext | undefined
export function usePopoverRootContext(optional?: boolean) {
  const instance = React.useContext(instanceContext(popoverPrimitive))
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
      useState: () => useSelect(instance, openOf),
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
