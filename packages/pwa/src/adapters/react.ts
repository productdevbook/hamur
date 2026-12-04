import { useSyncExternalStore } from "react"
import { useApp } from "@hamur/adapter-react"
import { PWA_OFF, type PwaActions, type PwaState } from "../client/store.ts"
import { pwaOf } from "./bind.ts"

export type { PwaActions, PwaState }

export function usePwa(): PwaState & PwaActions {
  const store = pwaOf(useApp())
  const state = useSyncExternalStore(store.subscribe, store.get, () => PWA_OFF)
  return { ...state, update: store.update, install: store.install }
}
