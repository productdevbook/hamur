import type { Ref } from "vue"
import { customRef, getCurrentScope, inject, onScopeDispose } from "vue"
import { stateArguments, requireApp } from "hamur/adapter"
import type { StateKey as StateKeyOf } from "hamur/app"
import { clearState as clearStateOf } from "hamur/app"
import { StateKey } from "../keys.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"
import { useHeldApp } from "./held-app.ts"

export function clearState(keys?: Parameters<typeof clearStateOf>[1], options?: { reset?: boolean }): void {
  clearStateOf(useHeldApp(), keys, options)
}

export function useState<T>(key: StateKeyOf<T>): Ref<T>
export function useState<T>(key: string, init?: T | (() => T)): Ref<T>
export function useState<T>(...args: unknown[]): Ref<T> {
  const { key, init } = stateArguments(args) as { key: string; init: T | (() => T) | undefined }
  const state = inject(StateKey, null)
  if (!state) requireApp("useState", HAMUR_E4104)
  state.use(key, init)
  return customRef<T>((track, trigger) => {
    if (getCurrentScope()) onScopeDispose(state.subscribe(key, trigger))
    return {
      get() {
        track()
        return state.get<T>(key) as T
      },
      set(value) {
        state.set(key, value)
      },
    }
  })
}
