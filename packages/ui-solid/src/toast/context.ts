import { createComponent, createContext, merge, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { instanceContext, usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { ToastObject } from './types'

/** The provider's instance and the toast a `Toast.Root` or a `Toast.Positioner` renders. */
interface ToastScope {
  readonly instance: AnyInstance
  readonly toast: ToastObject<any>
}

const RootScope = createContext<ToastScope | null>(null)
const PositionerScope = createContext<ToastScope | null>(null)

/** The nearest `Toast.Provider`'s instance; its `state` holds the toasts. */
export function useToastProviderContext() {
  const instance = useContext(instanceContext(toastPrimitive))
  if (!instance) throw new Error('Base UI: useToastManager must be used within <Toast.Provider>.')
  return instance
}

export function useToastScope() {
  const scope = useContext(RootScope)
  if (!scope) {
    throw new Error(
      'Base UI: ToastRootContext is missing. Toast parts must be used within <Toast.Root>.',
    )
  }
  return scope
}

export function usePositionerScope() {
  const scope = useContext(PositionerScope)
  if (!scope) {
    throw new Error(
      'Base UI: ToastPositionerContext is missing. ToastPositioner parts must be placed within <Toast.Positioner>.',
    )
  }
  return scope
}

/**
 * `children` read once, where the part resolves them. Read again (a merge of the props reads a
 * key more than once, and follows its parent), the neutral layer's props proxy creates the
 * children again: a re-render of the list made a toast's title and description anew.
 */
export function childrenOnce(props: { children?: unknown }) {
  let read = false
  let kids: unknown
  return () => {
    if (!read) {
      read = true
      kids = untrack(() => props.children)
    }
    return kids
  }
}

/** A part of one toast: its slot keyed by the toast's id; `children` are read once unless `own` says the props carry theirs. */
export function toastPart(
  scope: ToastScope,
  slot: string,
  props: object,
  tag: string,
  own = false,
) {
  const kids = childrenOnce(props)
  const keyed = merge(props, {
    get key() {
      return scope.toast.id
    },
    get toast() {
      return scope.toast
    },
  })
  const given = own
    ? keyed
    : merge(keyed, {
        get children() {
          return kids()
        },
      })
  return usePart(scope.instance, slot, given as UsePartProps, tag)
}

interface ScopeProps {
  toast: ToastObject<any>
  children?: JSX.Element | ((state: any) => JSX.Element)
}

/** A toast's Root or Positioner: its slot, with `scope` for the parts inside it. */
export function scopedPart(
  positioner: boolean,
  slot: string,
  props: ScopeProps,
  tag: string,
): JSX.Element {
  const scope: ToastScope = {
    instance: useToastProviderContext(),
    get toast() {
      return props.toast
    },
  }
  const Scope = positioner ? PositionerScope : RootScope
  const kids = childrenOnce(props)
  const children = (state: unknown) =>
    createComponent(Scope, {
      value: scope,
      get children() {
        const content = kids()
        return (
          typeof content === 'function' && content.length ? content(state) : content
        ) as JSX.Element
      },
    })
  return toastPart(
    scope,
    slot,
    merge(props, {
      get children() {
        return children
      },
    }),
    tag,
    true,
  )
}
