import type { Accessor } from "solid-js"
import { createSignal, onSettled } from "solid-js"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import { APP_UPDATE_OFF, createAppUpdate } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useAppUpdate(): { [K in keyof AppUpdateState]: Accessor<AppUpdateState[K]> } & AppUpdateActions {
  const store = createAppUpdate(useHeldApp())
  const [state, setState] = createSignal<AppUpdateState>(APP_UPDATE_OFF)
  onSettled(() => {
    setState(() => store.get())
    return store.subscribe(() => setState(() => store.get()))
  })
  return {
    available: () => state().available,
    buildId: () => state().buildId,
    time: () => state().time,
    check: store.check,
  }
}
