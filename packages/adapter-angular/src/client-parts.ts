import {
  APP_ID,
  DestroyRef,
  Directive,
  InjectionToken,
  PendingTasks,
  TemplateRef,
  ViewContainerRef,
  afterNextRender,
  assertInInjectionContext,
  computed,
  inject,
  signal,
  type Resource,
  type ResourceSnapshot,
  type Signal,
} from "@angular/core"
import { asyncDataOf, checkTransitionName, prehydrate, settledOf } from "hamur/adapter"
import { HAMUR_APP, mode, onServer, required } from "./context.ts"

/**
 * `<div *hamurDevOnly>…</div>` renders its template only in a dev build. A production client keeps the template's code:
 * a component named in it is a static import of the compiled one.
 */
@Directive({ selector: "[hamurDevOnly]" })
export class DevOnly {
  constructor() {
    if (mode.dev) inject(ViewContainerRef).createEmbeddedView(inject(TemplateRef))
  }
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

/**
 * The value of a lazy read, as Angular's `Resource<T>`: read with `@if (value.hasValue()) … @else if
 * (value.error()) … @else …`. On the server the render waits for it; `value()` throws the error of a rejected promise,
 * as Angular's own resources do.
 */
export function injectDeferred<T>(promise: PromiseLike<T> | T): Resource<Awaited<T>> {
  assertInInjectionContext(injectDeferred)
  type V = Awaited<T>
  const snapshot = signal<ResourceSnapshot<V | undefined>>({ status: "loading", value: undefined })
  const known = isThenable(promise) ? settledOf(promise) : ({ status: "fulfilled", value: promise } as const)
  if (known)
    snapshot.set(
      known.status === "fulfilled"
        ? { status: "resolved", value: known.value as V }
        : { status: "error", error: errorOf(known.reason) },
    )
  else {
    const done = onServer() ? inject(PendingTasks).add() : undefined
    const destroyed = { value: false }
    inject(DestroyRef).onDestroy(() => (destroyed.value = true))
    Promise.resolve(promise as PromiseLike<V>).then(
      (value) => {
        if (!destroyed.value) snapshot.set({ status: "resolved", value })
        done?.()
      },
      (reason: unknown) => {
        if (!destroyed.value) snapshot.set({ status: "error", error: errorOf(reason) })
        done?.()
      },
    )
  }
  const read = snapshot.asReadonly()
  return {
    value: computed(() => {
      const current = read()
      if (current.status === "error") throw current.error
      return current.value
    }),
    status: computed(() => read().status),
    error: computed(() => {
      const current = read()
      return current.status === "error" ? current.error : undefined
    }),
    isLoading: computed(() => read().status === "loading"),
    snapshot: read,
    hasValue: () => {
      const current = read()
      return current.status === "resolved" && current.value !== undefined
    },
  } as unknown as Resource<V>
}

const errorOf = (reason: unknown): Error => (reason instanceof Error ? reason : new Error(String(reason)))

/** `false` on the server and until the first render of a hydrated page is done; `true` at once after a client navigation. */
export function injectHydrated(): Signal<boolean> {
  assertInInjectionContext(injectHydrated)
  const app = required(HAMUR_APP, "injectHydrated")
  const hydrated = signal(typeof document !== "undefined" && !onServer() && !asyncDataOf(app).hydrating)
  const destroy = inject(DestroyRef)
  afterNextRender(() => {
    hydrated.set(!asyncDataOf(app).hydrating)
    destroy.onDestroy(app.hooks.hook("app:mounted", () => hydrated.set(true)))
  })
  return hydrated.asReadonly()
}

/** The counter `injectId` reads; a server-only component's render has one of its own, with a prefix, so it leaves the page's numbering alone. */
export const HAMUR_IDS = new InjectionToken<{ next: number; prefix: string }>("hamur ids", {
  providedIn: "root",
  factory: () => ({ next: 0, prefix: "" }),
})

/**
 * An id that is the same in the server's HTML and in hydration, `<APP_ID>-<n>`: Angular 22 has no id function of
 * its own, and the components of both renders are created in the same order.
 */
export function injectId(): string {
  assertInInjectionContext(injectId)
  const counter = inject(HAMUR_IDS)
  return `${counter.prefix}${inject(APP_ID)}-${counter.next++}`
}

/** The id for `data-hamur-p` on the element `fn` is called with, as an inline script before hydration; `undefined` in the browser. */
export function onPrehydrate(fn: (el: Element) => void): string | undefined {
  assertInInjectionContext(onPrehydrate)
  return prehydrate(required(HAMUR_APP, "onPrehydrate"), fn)
}

/** The `[style]` that names an element for a view transition. */
export function transitionName(name: string): { "view-transition-name": string } {
  return { "view-transition-name": checkTransitionName(name) }
}
