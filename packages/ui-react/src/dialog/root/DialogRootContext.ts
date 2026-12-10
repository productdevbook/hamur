'use client'
import * as React from 'react'
import { dialogPrimitive } from '@hamur/ui-dom/dialog'
import type { DialogRuntime } from '@hamur/ui-dom/dialog'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { instanceContext, useSelect } from '../../internals/primitive'

/** The root as the components composing Dialog's parts read it (Floating Panel). */
export interface DialogRootContext {
  useState(key: string): any
  readonly context: DialogRuntime['store']['context']
}

const adapters = new WeakMap<object, DialogRootContext>()
const selectors: Record<string, (state: any) => unknown> = {}
const selectorOf = (key: string) => (selectors[key] ??= (state) => state[key])

export function useDialogRootContext(optional?: false): DialogRootContext
export function useDialogRootContext(optional: true): DialogRootContext | undefined
export function useDialogRootContext(optional?: boolean) {
  const instance = React.useContext(instanceContext(dialogPrimitive))
  // A reader of the store wakes the root on commit, not on its first read after it.
  useIsoLayoutEffect(() => instance?.wake(), [instance])
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: DialogRootContext is missing. Dialog parts must be placed within <Dialog.Root>.',
    )
  }
  let adapter = adapters.get(instance)
  if (!adapter) {
    const store = () => (instance.api as DialogRuntime).store
    adapter = {
      // The instance's state where it mirrors the key: it notifies after the render that writes.
      useState: (key) =>
        key in instance.state
          ? useSelect(instance, selectorOf(key))
          : React.useSyncExternalStore(
              (listener) => store().subscribe(listener),
              () => store().select(key),
              () => store().select(key),
            ),
      get context() {
        return store().context
      },
    }
    adapters.set(instance, adapter)
  }
  return adapter
}
