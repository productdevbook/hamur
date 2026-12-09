import { setContext, untrack } from 'svelte'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import type { ToastRuntime } from '@hamur/ui-dom/toast'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { detachedInstance, provideInstance, useInstance } from '../internals/primitive.svelte'
import { styleToText } from '../internals/render'
import {
  fieldKey,
  provideRootScope,
  providePositionerScope,
  usePositionerScope,
  useRootScope,
  useToastProviderContext,
} from './context'
import type { ToastScope } from './context'
import { isRenderableContent } from './utils'

type Props = Record<string, any>
type Hooked = { slot: () => Props; rest: () => Props; readonly present?: boolean }
type Hook = (slotProps: () => Props, rest: () => Props, uid: string) => Hooked

/** The data attribute of the swipe direction, which upstream's tests read as the root's mapping. */
export const toastRootStateAttributesMapping = {
  swipeDirection: (value: string | undefined) => (value ? { 'data-swipe-direction': value } : null),
}

/**
 * The provider's `timeout`, `limit` and manager reach the runtime before its children's effects
 * run, so a toast they add is limited by the committed `limit`.
 */
export function useToastProvider(instance: AnyInstance, options: () => Props) {
  $effect.pre(() => {
    const { timeout, limit, toastManager } = options()
    untrack(() =>
      (instance.api as unknown as ToastRuntime).commit({ timeout, limit, toastManager }),
    )
  })
}

/** Outside a provider the portal still renders, over an instance no toast is added to. */
export function useToastPortal() {
  if (!useInstance(toastPrimitive.name)) provideInstance(detachedInstance(toastPrimitive))
}

/** A part of one toast: its slot is keyed by the toast's id. */
const keyed = (slotProps: () => Props, toast: () => ScopeToast) => () => ({
  ...slotProps(),
  toast: toast(),
  key: toast().id,
})
type ScopeToast = ToastScope['toast']

/** What a Root or a Positioner renders is the toast it is given: the parts inside it read it. */
const owner =
  (provide: (scope: ToastScope) => void): Hook =>
  (slotProps, rest) => {
    useToastProviderContext()
    const toast = () => rest().toast as ScopeToast
    provide({
      get toast() {
        return toast()
      },
    })
    return {
      slot: keyed(slotProps, toast),
      rest: () => {
        const { toast: _toast, ...others } = rest()
        return others
      },
    }
  }
export const useToastRoot = owner(provideRootScope)
export const useToastPositioner = owner(providePositionerScope)

export const useToastArrow: Hook = (slotProps, rest) => {
  const scope = usePositionerScope()
  return { slot: keyed(slotProps, () => scope.toast), rest }
}

export const useToastPart: Hook = (slotProps, rest) => {
  const scope = useRootScope()
  return { slot: keyed(slotProps, () => scope.toast), rest }
}

/** A title or a description: its own id, and rendered only with something to show. */
function useLabel(field: 'title' | 'description'): Hook {
  return (slotProps, rest, uid) => {
    const scope = useRootScope()
    setContext(fieldKey, field)
    return {
      slot: keyed(slotProps, () => scope.toast),
      rest: () => ({ ...rest(), id: rest().id ?? `base-ui-${uid}` }),
      get present() {
        // A `render` snippet is assumed to render content: its children cannot be read.
        return (
          rest().children != null ||
          rest().render != null ||
          isRenderableContent(scope.toast[field])
        )
      },
    }
  }
}
export const useToastTitle = useLabel('title')
export const useToastDescription = useLabel('description')

const resolve = (value: unknown, state: unknown) =>
  typeof value === 'function' ? value(state) : value

/** The toast's `actionProps` over the author's props: handlers run both, classes and styles join. */
function mergeAction(own: Props, action: Props | undefined): Props {
  if (!action) return own
  const { children: _children, ...given } = action
  const merged: Props = { ...own }
  for (const key of Object.keys(given)) {
    const prev = merged[key]
    const next = given[key]
    if (prev == null) merged[key] = next
    else if (typeof prev === 'function' && typeof next === 'function' && key.startsWith('on')) {
      merged[key] = (...args: unknown[]) => {
        prev(...args)
        next(...args)
      }
    } else if (key === 'class') {
      merged[key] = (state: unknown) => [resolve(prev, state), resolve(next, state)]
    } else if (key === 'style') {
      merged[key] = (state: unknown) =>
        `${styleToText(resolve(prev, state))};${styleToText(resolve(next, state))}`
    } else merged[key] = next
  }
  return merged
}

export const useToastAction: Hook = (slotProps, rest) => {
  const scope = useRootScope()
  setContext(fieldKey, 'action')
  return {
    slot: keyed(slotProps, () => scope.toast),
    rest: () => mergeAction(rest(), scope.toast.actionProps),
    get present() {
      return (
        isRenderableContent(scope.toast.actionProps?.children) ||
        rest().children != null ||
        rest().render != null
      )
    },
  }
}
