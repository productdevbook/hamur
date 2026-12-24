import { getCurrentInstance, inject, onActivated, onDeactivated, onMounted, onUnmounted } from "vue"
import type {
  AfterNavigateHook,
  BeforeNavigateHook,
  NavigateHook,
  NavigationHookKind,
  Navigation,
  NavigationBlocker,
  NavigationGuard,
  RouteGuardKind,
} from "hamur/adapter"
import { navigationHook, navigationBlocker, routeGuard } from "hamur/adapter"
import { EntryKey } from "../keys.ts"
import { whileMounted } from "./shared.ts"

function navigationHookWhileMounted(kind: NavigationHookKind, fn: (navigation: Navigation) => unknown): void {
  let off: (() => void) | undefined
  onMounted(() => (off = navigationHook(kind, fn as never)))
  onUnmounted(() => off?.())
}

export const onBeforeNavigate = (fn: BeforeNavigateHook): void => navigationHookWhileMounted("before", fn)

export const onNavigate = (fn: NavigateHook): void => navigationHookWhileMounted("navigate", fn)

export const onAfterNavigate = (fn: AfterNavigateHook): void => navigationHookWhileMounted("after", fn)

// `ShapeFlags.COMPONENT_SHOULD_KEEP_ALIVE` of @vue/runtime-core 3.5.44: set on the vnode `KeepAlive` caches; `onActivated` never runs for one it leaves out.
const SHOULD_KEEP_ALIVE = 256

function keptByKeepAlive(): boolean {
  for (let instance = getCurrentInstance(); instance?.parent; instance = instance.parent) {
    if ((instance.parent.vnode.type as { __isKeepAlive?: boolean }).__isKeepAlive)
      return (instance.vnode.shapeFlag & SHOULD_KEEP_ALIVE) !== 0
  }
  return false
}

/** Runs `fn` after the component mounts and each time its kept page is shown again (`onActivated`). */
export function onPageActivated(fn: () => void): void {
  if (keptByKeepAlive()) onActivated(fn)
  else onMounted(fn)
}

/** Runs `fn` each time its kept page is hidden and when the component unmounts (`onDeactivated`). */
export function onPageDeactivated(fn: () => void): void {
  if (keptByKeepAlive()) onDeactivated(fn)
  else onUnmounted(fn)
}

function routeGuardWhileMounted(kind: RouteGuardKind, fn: NavigationGuard): void {
  const entry = inject(EntryKey, null)
  whileMounted(() => routeGuard(kind, entry?.(), fn))
}

export const onBeforeRouteLeave = (fn: NavigationGuard): void => routeGuardWhileMounted("leave", fn)

export const onBeforeRouteUpdate = (fn: NavigationGuard): void => routeGuardWhileMounted("update", fn)

export function usePreventNavigate(fn: NavigationBlocker): void {
  whileMounted(() => navigationBlocker(fn))
}
