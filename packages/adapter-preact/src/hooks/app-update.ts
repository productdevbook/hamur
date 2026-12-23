import { useEffect, useState as useLocalState } from "preact/hooks"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import { APP_UPDATE_OFF, createAppUpdate } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useAppUpdate(): AppUpdateState & AppUpdateActions {
  const store = createAppUpdate(useHeldApp())
  const [state, setState] = useLocalState<AppUpdateState>(APP_UPDATE_OFF)
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  return { ...state, check: store.check }
}
