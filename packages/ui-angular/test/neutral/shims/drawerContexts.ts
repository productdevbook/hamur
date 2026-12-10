/**
 * The hooks of the Drawer context modules that upstream's tests call from their own function
 * components (`useDrawerRootContext`, `useDrawerProviderContext`, `useDialogRootContext`,
 * `useDrawerSnapPoints`). They read the instances the Angular parts made from the injector of the
 * component that renders, and render it again when the instance's state changes.
 *
 * A function component renders while the template is created, before the inputs of the roots
 * around it are bound, and an instance made then would keep the defaults of unbound inputs. The
 * hooks read the instance from the next microtask on.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { dialogPrimitive } from '@hamur/ui-dom/dialog'
import type { DialogRuntime } from '@hamur/ui-dom/dialog'
import {
  drawerContext,
  drawerPrimitive,
  drawerProviderPrimitive,
  nearestDrawer,
} from '@hamur/ui-dom/drawer'
import { instanceOf, tokenOf } from '../../../src/internals/primitive'
import { currentHostInjector } from '../adapter'

/** Whether the roots' inputs are bound: false for the render in the creation pass, true after it. */
function useBound() {
  const [bound, setBound] = useState(false)
  useEffect(() => queueMicrotask(() => setBound(true)), [])
  return bound
}

/** The instance of the nearest root of `primitive`'s family: `null` without one, `undefined` before the inputs are bound. */
function useInstance(primitive: Primitive) {
  const root = currentHostInjector().get(tokenOf(primitive), null)
  const bound = useBound()
  if (!root) return null
  return bound ? instanceOf(root) : undefined
}

/** The value `select` reads from the instance's state: the component renders again when it changes. */
function useSelect<T>(
  instance: AnyInstance | null | undefined,
  select: (state: any, options: any) => T,
): T {
  const value = instance ? select(instance.state, instance.options) : (undefined as T)
  const subscribe = useMemo(
    () => (notify: () => void) => {
      if (!instance) return () => {}
      let last = value
      return instance.watch((tracker) => {
        const view = instance.view(tracker)
        const next = select(view.state, view.options)
        if (!Object.is(next, last)) {
          last = next
          notify()
        }
      })
    },
    [instance, select],
  )
  return useSyncExternalStore(
    subscribe,
    () => value,
    () => value,
  )
}

const activeOf = (state: { active: boolean }) => state.active
const resolvedOf = (state: { resolvedSnapPoints: unknown }) => state.resolvedSnapPoints
const offsetOf = (state: { snapPointOffset: unknown }) => state.snapPointOffset
const rendered = (state: Record<string, unknown>) =>
  [
    typeof state.snapPoint,
    state.snapPoint,
    state.popupHeight,
    state.frontmostHeight,
    state.hasNestedDrawer,
    state.nestedSwiping,
  ].join('|')

const stub = { getSnapshot: () => 0, subscribe: () => () => {} }
const unbound = new Proxy(
  {},
  {
    get: (_target, key) =>
      key === 'nestedSwipeProgressStore'
        ? stub
        : /^(on|set|notify)/.test(String(key))
          ? () => {}
          : undefined,
  },
) as ReturnType<typeof drawerContext>

export function useDrawerRootContext(optional?: boolean) {
  const root = useInstance(drawerPrimitive)
  const instance = root ? nearestDrawer(root) : root
  useSelect(instance, rendered)
  if (instance === undefined) return unbound
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
    )
  }
  return drawerContext(instance)
}

export function useDrawerProviderContext() {
  const instance = useInstance(drawerProviderPrimitive)
  useSelect(instance, activeOf)
  return (instance?.api as any) ?? undefined
}

/** The dialog root, with the `useState` of upstream's store. */
export function useDialogRootContext(optional?: boolean) {
  const instance = useInstance(dialogPrimitive)
  if (instance === null) {
    if (optional) return undefined
    throw new Error(
      'Base UI: DialogRootContext is missing. Dialog parts must be placed within <Dialog.Root>.',
    )
  }
  const store = () => (instance!.api as DialogRuntime).store
  return {
    useState: (key: string) =>
      useSyncExternalStore(
        (listener) => (instance ? store().subscribe(listener) : () => {}),
        () => (instance ? store().select(key as never) : undefined),
        () => (instance ? store().select(key as never) : undefined),
      ),
    get context() {
      return store().context
    },
  }
}

/** The resolved snap points of the drawer, read from the root context and its state. */
export function useDrawerSnapPoints() {
  const context = useDrawerRootContext() as NonNullable<ReturnType<typeof useDrawerRootContext>>
  const root = useInstance(drawerPrimitive)
  const instance = root ? nearestDrawer(root) : root
  const resolvedSnapPoints = useSelect(instance, resolvedOf)
  const activeSnapPointOffset = useSelect(instance, offsetOf)
  return {
    snapPoints: context.snapPoints,
    activeSnapPoint: context.activeSnapPoint,
    setActiveSnapPoint: context.setActiveSnapPoint,
    popupHeight: context.popupHeight,
    resolvedSnapPoints,
    activeSnapPointOffset,
  }
}
