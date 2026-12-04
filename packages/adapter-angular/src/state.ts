import {
  DestroyRef,
  afterNextRender,
  assertInInjectionContext,
  computed,
  inject,
  signal,
  untracked,
  type Signal,
  type WritableSignal,
} from "@angular/core"
import { stateArguments } from "hamur/adapter"
import { syncedState, useCookie as cookieOf } from "hamur/app"
import type { StateKey, SyncedStateOptions, UseCookieOptions } from "hamur/app"
import { HAMUR_APP, required } from "./context.ts"

/** A signal that reads `source` and writes through `write`: the store is the one value, the signal only follows it. */
export function writableOf<T>(source: Signal<T>, write: (value: T) => void): WritableSignal<T> {
  const read = computed(source)
  return Object.assign(read, {
    set: write,
    update: (change: (value: T) => T) => write(change(untracked(source))),
    asReadonly: () => read,
  }) as unknown as WritableSignal<T>
}

/** The app's state under `key`, in the payload; `init` runs once per key. */
export function injectState<T>(key: StateKey<T>): WritableSignal<T>
export function injectState<T>(key: string, init?: T | (() => T)): WritableSignal<T>
export function injectState<T>(...args: unknown[]): WritableSignal<T> {
  assertInInjectionContext(injectState)
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const store = required(HAMUR_APP, "injectState").state
  const value = signal(store.use<T>(key, init) as T)
  inject(DestroyRef).onDestroy(store.subscribe(key, (next) => value.set(next as T)))
  return writableOf(value, (next) => store.set(key, next))
}

/** A cookie of the request on the server and of `document.cookie` in the browser; a write sets it, `undefined` deletes it. */
export function injectCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & { default: () => T },
): WritableSignal<T>
export function injectCookie<T = string>(
  name: string,
  options?: Omit<UseCookieOptions<T>, "app">,
): WritableSignal<T | undefined>
export function injectCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> = {},
): WritableSignal<T | undefined> {
  assertInInjectionContext(injectCookie)
  const cookie = cookieOf<T>(name, { ...options, app: required(HAMUR_APP, "injectCookie") })
  const value = signal<T | undefined>(cookie.get())
  inject(DestroyRef).onDestroy(cookie.subscribe((next) => value.set(next)))
  return writableOf(value, (next) => cookie.set(next))
}

/** The value of `key` in the room, shared through the page's socket; `initial` until the first render is done. */
export function injectSyncedState<T>(key: string, initial: T, options: SyncedStateOptions = {}): WritableSignal<T> {
  assertInInjectionContext(injectSyncedState)
  const state = syncedState(key, initial, options)
  const value = signal(initial)
  const destroy = inject(DestroyRef)
  afterNextRender(() => {
    value.set(state.get())
    destroy.onDestroy(state.subscribe((next) => value.set(next)))
  })
  return writableOf(value, (next) => state.set(next))
}
