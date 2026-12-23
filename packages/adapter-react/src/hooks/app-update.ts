import { useSyncExternalStore } from "react"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import { APP_UPDATE_OFF, createAppUpdate } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useAppUpdate(): AppUpdateState & AppUpdateActions {
  const store = createAppUpdate(useHeldApp())
  const state = useSyncExternalStore(store.subscribe, store.get, () => APP_UPDATE_OFF)
  return { ...state, check: store.check }
}
