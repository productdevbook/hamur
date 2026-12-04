import { rerunOnHydrate, useApp } from "@hamur/adapter-html"
import type { PwaActions, PwaState, PwaStore } from "../client/store.ts"
import { pwaOf } from "./bind.ts"

export type { PwaActions, PwaState }

export function usePwa(): PwaState & PwaActions & Pick<PwaStore, "subscribe"> {
  rerunOnHydrate()
  const store = pwaOf(useApp())
  return {
    get needRefresh() {
      return store.get().needRefresh
    },
    get offlineReady() {
      return store.get().offlineReady
    },
    get installable() {
      return store.get().installable
    },
    subscribe: store.subscribe,
    update: store.update,
    install: store.install,
  }
}
