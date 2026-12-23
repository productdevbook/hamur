import { createSubscriber } from "svelte/reactivity"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import { createAppUpdate } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useAppUpdate(): AppUpdateState & AppUpdateActions {
  const store = createAppUpdate(useHeldApp())
  const subscribe = createSubscriber((update) => store.subscribe(update))
  const read = <K extends keyof AppUpdateState>(key: K): AppUpdateState[K] => {
    subscribe()
    return store.get()[key]
  }
  return {
    get available() {
      return read("available")
    },
    get buildId() {
      return read("buildId")
    },
    get time() {
      return read("time")
    },
    check: store.check,
  }
}
