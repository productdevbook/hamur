import type { Accessor } from "solid-js"
import { createSignal, onSettled, untrack } from "solid-js"
import type { StateKey } from "hamur/app"
import { clearState as clearStateOf } from "hamur/app"
import { stateArguments } from "hamur/adapter"
import { useAppState } from "../contexts.ts"
import { useHeldApp } from "./held-app.ts"

export function clearState(keys?: Parameters<typeof clearStateOf>[1], options?: { reset?: boolean }): void {
  clearStateOf(useHeldApp(), keys, options)
}

export function useState<T>(key: StateKey<T>): [Accessor<T>, (next: T | ((prev: T) => T)) => T]
export function useState<T = unknown>(
  key: string,
  init?: T | (() => T),
): [Accessor<T>, (next: T | ((prev: T) => T)) => T]
export function useState<T = unknown>(...args: unknown[]): [Accessor<T>, (next: T | ((prev: T) => T)) => T] {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const store = untrack(useAppState("useState")).app.state
  if (!store) throw new Error("useState() needs the app state store")
  const [value, setValue] = createSignal<T>(store.use<T>(key, init) as Exclude<T, Function>)
  onSettled(() => {
    setValue(() => store.get<T>(key) as T)
    return store.subscribe(key, (next) => setValue(() => next as T))
  })
  const set = (next: T | ((prev: T) => T)): T => {
    const resolved = typeof next === "function" ? (next as (prev: T) => T)(store.get<T>(key) as T) : next
    store.set(key, resolved)
    return resolved
  }
  return [value, set]
}
