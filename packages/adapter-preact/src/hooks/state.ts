import { useSourceValue } from "./source-value.ts"
import { useCallback, useContext } from "preact/hooks"
import { stateArguments, requireApp } from "hamur/adapter"
import type { StateKey } from "hamur/app"
import { clearState as clearStateOf } from "hamur/app"
import { HAMUR_E4401 } from "../diagnostics/HAMUR_E4401.ts"
import { RootContext } from "../contexts.ts"
import { useHeldApp } from "./held-app.ts"

export function clearState(keys?: Parameters<typeof clearStateOf>[1], options?: { reset?: boolean }): void {
  clearStateOf(useHeldApp(), keys, options)
}

export function useState<T>(key: StateKey<T>): [T, (value: T | ((previous: T) => T)) => void]
export function useState<T>(key: string, init?: T | (() => T)): [T, (value: T | ((previous: T) => T)) => void]
export function useState<T>(...args: unknown[]): [T, (value: T | ((previous: T) => T)) => void] {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const state = useContext(RootContext).state
  if (!state) requireApp("useState", HAMUR_E4401)
  state.use(key, init)
  const value = useSourceValue(
    state,
    key,
    () => state.get<T>(key) as T,
    (sync) => state.subscribe(key, sync),
  )
  const set = useCallback(
    (next: T | ((previous: T) => T)) =>
      state.set(key, typeof next === "function" ? (next as (previous: T) => T)(state.get<T>(key) as T) : next),
    [state, key],
  )
  return [value, set]
}
