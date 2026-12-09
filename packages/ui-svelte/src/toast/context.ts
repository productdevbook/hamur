import { getContext, setContext } from 'svelte'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import { useInstance } from '../internals/primitive.svelte'
import type { ToastObject } from './types'

/** The nearest `Toast.Provider`'s instance; its `state` holds the toasts. */
export function useToastProviderContext() {
  const instance = useInstance(toastPrimitive.name)
  if (!instance) {
    throw new Error('Base UI: useToastManager must be used within <Toast.Provider>.')
  }
  return instance
}

/** The toast a `Toast.Root` or a `Toast.Positioner` renders, for the parts inside it. */
export interface ToastScope {
  readonly toast: ToastObject<any>
}

/** Which of a toast's contents (`title`, `description`, `action`) a label part shows. */
export const fieldKey = Symbol('ToastLabelField')
const rootKey = Symbol('ToastRoot')
const positionerKey = Symbol('ToastPositioner')

export const provideRootScope = (scope: ToastScope) => setContext(rootKey, scope)
export const providePositionerScope = (scope: ToastScope) => setContext(positionerKey, scope)

export function useRootScope(): ToastScope {
  const scope = getContext<ToastScope | undefined>(rootKey)
  if (!scope) {
    throw new Error(
      'Base UI: ToastRootContext is missing. Toast parts must be used within <Toast.Root>.',
    )
  }
  return scope
}

export function usePositionerScope(): ToastScope {
  const scope = getContext<ToastScope | undefined>(positionerKey)
  if (!scope) {
    throw new Error(
      'Base UI: ToastPositionerContext is missing. ToastPositioner parts must be placed within <Toast.Positioner>.',
    )
  }
  return scope
}
