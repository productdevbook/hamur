import { DestroyRef, assertInInjectionContext, computed, inject, signal, untracked, type Signal } from "@angular/core"
import type { ErrorPageProps } from "hamur/app"
import { HAMUR_APP, HAMUR_CAUGHT, HAMUR_ROOT_TREE, HAMUR_ROUTE, required } from "./context.ts"

/** The error a route boundary or not-found component shows, below it too; else the app's error, `null` when there is none. */
export function injectError(): Signal<ErrorPageProps | null> {
  assertInInjectionContext(injectError)
  const caught = inject(HAMUR_CAUGHT, { optional: true })
  if (caught) return signal(caught).asReadonly()
  const store = required(HAMUR_APP, "injectError").error
  const route = required(HAMUR_ROUTE, "injectError")
  // Only the error page follows the store: the navigator empties it after the next page has rendered.
  if (!untracked(required(HAMUR_ROOT_TREE, "injectError")).error) return computed(() => route().error ?? null)
  const error = signal((store?.get() ?? untracked(route).error) as ErrorPageProps | undefined)
  if (store) inject(DestroyRef).onDestroy(store.subscribe(() => error.set(store.get() ?? untracked(route).error)))
  return computed(() => error() ?? null)
}
