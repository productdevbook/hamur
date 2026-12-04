import { DestroyRef, InjectionToken, afterNextRender, assertInInjectionContext, inject } from "@angular/core"
import { onServer } from "./context.ts"

/** The shown state of one keep-alive wrapper and the `onPageActivated`/`onPageDeactivated` functions under it. */
export interface Activation {
  hidden: boolean
  readonly parent: Activation | undefined
  readonly children: Set<Activation>
  readonly on: Set<() => void>
  readonly off: Set<() => void>
}

/** The nearest keep-alive wrapper above a component; absent when its page is not kept. */
export const HAMUR_ACTIVATION = new InjectionToken<Activation>("hamur activation")

export function activation(parent: Activation | undefined, hidden: boolean): Activation {
  const own: Activation = { hidden, parent, children: new Set(), on: new Set(), off: new Set() }
  parent?.children.add(own)
  return own
}

export function detach(own: Activation): void {
  own.parent?.children.delete(own)
}

/** Whether a page under `own` is on screen: no wrapper above it is hidden. */
export function shown(own: Activation | undefined): boolean {
  return !own || (!own.hidden && shown(own.parent))
}

let queue: Array<{ shown: boolean; fn: () => void }> | undefined

/** Runs `fn` once the commit is done; within one commit every deactivation runs before any activation, so a hide comes before the show it makes room for. */
function later(isShown: boolean, fn: () => void): void {
  if (!queue) {
    queue = []
    queueMicrotask(() => {
      const run = queue!
      queue = undefined
      for (const item of run) if (!item.shown) item.fn()
      for (const item of run) if (item.shown) item.fn()
    })
  }
  queue.push({ shown: isShown, fn })
}

function fire(own: Activation, isShown: boolean): void {
  for (const fn of isShown ? own.on : own.off) later(isShown, fn)
  for (const child of own.children) if (!child.hidden) fire(child, isShown)
}

export function setHidden(own: Activation, hidden: boolean): void {
  if (own.hidden === hidden) return
  const before = shown(own)
  own.hidden = hidden
  if (shown(own) !== before) fire(own, !before)
}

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
