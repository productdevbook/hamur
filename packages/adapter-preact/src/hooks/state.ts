import { useCallback, useContext, useEffect, useState as useLocalState } from "preact/hooks"
import { stateArguments, requireApp } from "hamur/adapter"
import type { StateKey } from "hamur/app"
import { clearState as clearStateOf } from "hamur/app"
import { HAMUR_E4401 } from "../diagnostics/HAMUR_E4401.ts"
import { StateContext } from "../contexts.ts"
import { useHeldApp } from "./held-app.ts"

export function clearState(keys?: Parameters<typeof clearStateOf>[1], options?: { reset?: boolean }): void {
  clearStateOf(useHeldApp(), keys, options)
}

export function useState<T>(key: StateKey<T>): [T, (value: T | ((previous: T) => T)) => void]
export function useState<T>(key: string, init?: T | (() => T)): [T, (value: T | ((previous: T) => T)) => void]
export function useState<T>(...args: unknown[]): [T, (value: T | ((previous: T) => T)) => void] {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const state = useContext(StateContext)
  if (!state) requireApp("useState", HAMUR_E4401)
  state.use(key, init)
  const [value, setValue] = useLocalState(() => state.get<T>(key) as T)
  useEffect(() => {
    setValue(state.get<T>(key) as T)
    return state.subscribe(key, () => setValue(state.get<T>(key) as T))
  }, [state, key])
  const set = useCallback(
    (next: T | ((previous: T) => T)) =>
      state.set(key, typeof next === "function" ? (next as (previous: T) => T)(state.get<T>(key) as T) : next),
    [state, key],
  )
  return [value, set]
}
