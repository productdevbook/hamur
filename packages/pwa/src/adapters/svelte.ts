import { createSubscriber } from "svelte/reactivity"
import { useApp } from "@hamur/adapter-svelte"
import type { PwaActions, PwaState } from "../client/store.ts"
import { pwaOf } from "./bind.ts"

export type { PwaActions, PwaState }

export function usePwa(): PwaState & PwaActions {
  const store = pwaOf(useApp())
  const subscribe = createSubscriber((update) => store.subscribe(update))
  const read = <K extends keyof PwaState>(key: K): PwaState[K] => {
    subscribe()
    return store.get()[key]
  }
  return {
    get needRefresh() {
      return read("needRefresh")
    },
    get offlineReady() {
      return read("offlineReady")
    },
    get installable() {
      return read("installable")
    },
    update: store.update,
    install: store.install,
  }
}
