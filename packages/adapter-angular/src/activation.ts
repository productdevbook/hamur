import { DestroyRef, InjectionToken, afterNextRender, assertInInjectionContext, inject } from "@angular/core"
import { later, shown } from "hamur/adapter"
import type { Activation } from "hamur/adapter"
import { onServer } from "./context.ts"

/** The nearest keep-alive wrapper above a component; absent when its page is not kept. */
export const HAMUR_ACTIVATION = new InjectionToken<Activation>("hamur activation")

/** Runs `fn` after the component's first render and each time its kept page is shown again. */
export function onPageActivated(fn: () => void): void {
  assertInInjectionContext(onPageActivated)
  const own = inject(HAMUR_ACTIVATION, { optional: true }) ?? undefined
  const destroy = inject(DestroyRef)
  const run = () => fn()
  own?.on.add(run)
  afterNextRender(() => {
    if (shown(own)) later(true, run)
  })
  destroy.onDestroy(() => void own?.on.delete(run))
}

/** Runs `fn` each time its kept page is hidden and when the component is destroyed on screen. */
export function onPageDeactivated(fn: () => void): void {
  assertInInjectionContext(onPageDeactivated)
  if (onServer()) return
  const own = inject(HAMUR_ACTIVATION, { optional: true }) ?? undefined
  const run = () => fn()
  own?.off.add(run)
  inject(DestroyRef).onDestroy(() => {
    own?.off.delete(run)
    if (shown(own)) later(false, run)
  })
}
