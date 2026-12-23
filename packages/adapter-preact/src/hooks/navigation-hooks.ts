import { useContext, useEffect, useLayoutEffect, useRef } from "preact/hooks"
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
import { navigationHook, navigationBlocker, routeGuard, later, shown } from "hamur/adapter"
import { ActivationContext, EntryContext } from "../contexts.ts"

function useNavigationHook(kind: NavigationHookKind, fn: (navigation: Navigation) => unknown): void {
  const latest = useRef(fn)
  latest.current = fn
  useLayoutEffect(() => navigationHook(kind, ((navigation: Navigation) => latest.current(navigation)) as never), [kind])
}

export const onBeforeNavigate = (fn: BeforeNavigateHook): void => useNavigationHook("before", fn)

export const onNavigate = (fn: NavigateHook): void => useNavigationHook("navigate", fn)

export const onAfterNavigate = (fn: AfterNavigateHook): void => useNavigationHook("after", fn)

/** Runs `fn` after the component mounts and each time its kept page is shown again. */
export function onPageActivated(fn: () => void): void {
  const own = useContext(ActivationContext)
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => {
    const run = () => latest.current()
    if (shown(own)) later(true, run)
    own?.on.add(run)
    return () => void own?.on.delete(run)
  }, [own])
}

/** Runs `fn` each time its kept page is hidden and when the component unmounts on screen. */
export function onPageDeactivated(fn: () => void): void {
  const own = useContext(ActivationContext)
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => {
    const run = () => latest.current()
    own?.off.add(run)
    return () => {
      own?.off.delete(run)
      if (shown(own)) later(false, run)
    }
  }, [own])
}

function useRouteGuard(kind: RouteGuardKind, fn: NavigationGuard): void {
  const entry = useContext(EntryContext)
  const latest = useRef(fn)
  latest.current = fn
  useLayoutEffect(() => routeGuard(kind, entry ?? undefined, (to, from) => latest.current(to, from)), [kind, entry])
}

export const onBeforeRouteLeave = (fn: NavigationGuard): void => useRouteGuard("leave", fn)

export const onBeforeRouteUpdate = (fn: NavigationGuard): void => useRouteGuard("update", fn)

export function usePreventNavigate(fn: NavigationBlocker): void {
  const latest = useRef(fn)
  latest.current = fn
  useLayoutEffect(() => navigationBlocker((args) => latest.current(args)), [])
}
