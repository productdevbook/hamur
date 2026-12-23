import { onCleanup, onSettled, useContext } from "solid-js"
import { isServer } from "@solidjs/web"
import type {
  AfterNavigateHook,
  BeforeNavigateHook,
  NavigateHook,
  NavigationBlocker,
  NavigationGuard,
  RouteGuardKind,
} from "hamur/adapter"
import { navigationHook, navigationBlocker, routeGuard, later, shown } from "hamur/adapter"
import { ActivationContext, LevelContext } from "../contexts.ts"

export const onBeforeNavigate = (fn: BeforeNavigateHook): void => onSettled(() => navigationHook("before", fn))

export const onNavigate = (fn: NavigateHook): void => onSettled(() => navigationHook("navigate", fn))

export const onAfterNavigate = (fn: AfterNavigateHook): void => onSettled(() => navigationHook("after", fn))

/** Runs `fn` after the component mounts and each time its kept page is shown again. */
export function onPageActivated(fn: () => void): void {
  if (isServer) return
  const own = useContext(ActivationContext)
  onSettled(() => {
    if (shown(own ?? undefined)) later(true, fn)
    own?.on.add(fn)
  })
  onCleanup(() => void own?.on.delete(fn))
}

/** Runs `fn` each time its kept page is hidden and when the component unmounts on screen. */
export function onPageDeactivated(fn: () => void): void {
  if (isServer) return
  const own = useContext(ActivationContext)
  let mounted = false
  onSettled(() => {
    mounted = true
    own?.off.add(fn)
  })
  onCleanup(() => {
    own?.off.delete(fn)
    if (mounted && shown(own ?? undefined)) later(false, fn)
  })
}

function routeGuardWhileMounted(kind: RouteGuardKind, fn: NavigationGuard): void {
  const level = useContext(LevelContext)
  const entry = level ? level.state().components[level.index]?.id : undefined
  onSettled(() => routeGuard(kind, entry, fn))
}

export const onBeforeRouteLeave = (fn: NavigationGuard): void => routeGuardWhileMounted("leave", fn)

export const onBeforeRouteUpdate = (fn: NavigationGuard): void => routeGuardWhileMounted("update", fn)

export const usePreventNavigate = (fn: NavigationBlocker): void => onSettled(() => navigationBlocker(fn))
