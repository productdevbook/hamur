import { getContext, onMount } from "svelte"
import type {
  AfterNavigateHook,
  BeforeNavigateHook,
  NavigateHook,
  NavigationBlocker,
  NavigationGuard,
  Activation,
} from "hamur/adapter"
import { navigationHook, navigationBlocker, routeGuard, later, shown } from "hamur/adapter"
import type { Level } from "../contexts.ts"
import { ACTIVATION_KEY, LEVEL_KEY } from "../contexts.ts"

export const onBeforeNavigate = (fn: BeforeNavigateHook): void => onMount(() => navigationHook("before", fn))

export const onNavigate = (fn: NavigateHook): void => onMount(() => navigationHook("navigate", fn))

export const onAfterNavigate = (fn: AfterNavigateHook): void => onMount(() => navigationHook("after", fn))

/** Runs `fn` after the component mounts and each time its kept page is shown again. */
export function onPageActivated(fn: () => void): void {
  const own = getContext<Activation | undefined>(ACTIVATION_KEY)
  onMount(() => {
    if (shown(own)) later(true, fn)
    own?.on.add(fn)
    return () => void own?.on.delete(fn)
  })
}

/** Runs `fn` each time its kept page is hidden and when the component unmounts on screen. */
export function onPageDeactivated(fn: () => void): void {
  const own = getContext<Activation | undefined>(ACTIVATION_KEY)
  onMount(() => {
    own?.off.add(fn)
    return () => {
      own?.off.delete(fn)
      if (shown(own)) later(false, fn)
    }
  })
}

export function onBeforeRouteLeave(fn: NavigationGuard): void {
  const level = getContext<Level | undefined>(LEVEL_KEY)
  onMount(() => routeGuard("leave", level?.id, fn))
}

export function onBeforeRouteUpdate(fn: NavigationGuard): void {
  const level = getContext<Level | undefined>(LEVEL_KEY)
  onMount(() => routeGuard("update", level?.id, fn))
}

export const usePreventNavigate = (fn: NavigationBlocker): void => onMount(() => navigationBlocker(fn))
