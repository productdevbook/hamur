import { createSignal, onSettled, type Accessor } from "solid-js"
import { useApp } from "@hamur/adapter-solid"
import { PWA_OFF, type PwaActions, type PwaState } from "../client/store.ts"
import { pwaOf } from "./bind.ts"

export type { PwaActions, PwaState }

export function usePwa(): { [K in keyof PwaState]: Accessor<PwaState[K]> } & PwaActions {
  const store = pwaOf(useApp())
  const [state, setState] = createSignal<PwaState>(PWA_OFF)
  onSettled(() => {
    setState(() => store.get())
    return store.subscribe(() => setState(() => store.get()))
  })
  return {
    needRefresh: () => state().needRefresh,
    offlineReady: () => state().offlineReady,
    installable: () => state().installable,
    update: store.update,
    install: store.install,
  }
}
