import { createSubscriber } from "svelte/reactivity"
import type { StateKey } from "hamur/app"
import { clearState as clearStateOf } from "hamur/app"
import { stateArguments } from "hamur/adapter"
import { useAppState } from "../contexts.ts"
import { useHeldApp } from "./held-app.ts"

export function clearState(keys?: Parameters<typeof clearStateOf>[1], options?: { reset?: boolean }): void {
  clearStateOf(useHeldApp(), keys, options)
}

export function useState<T>(key: StateKey<T>): { value: T }
export function useState<T = unknown>(key: string, init?: T | (() => T)): { value: T }
export function useState<T = unknown>(...args: unknown[]): { value: T } {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const store = useAppState("useState")().app.state
  if (!store) throw new Error("useState() needs the app state store")
  store.use(key, init)
  const subscribe = createSubscriber((update) => store.subscribe(key, update))
  return {
    get value() {
      subscribe()
      return store.get<T>(key) as T
    },
    set value(next: T) {
      store.set(key, next)
    },
  }
}
