import { useEffect, useState } from "preact/hooks"
import { useApp } from "@hamur/adapter-preact"
import { PWA_OFF, type PwaActions, type PwaState } from "../client/store.ts"
import { pwaOf } from "./bind.ts"

export type { PwaActions, PwaState }

export function usePwa(): PwaState & PwaActions {
  const store = pwaOf(useApp())
  const [state, setState] = useState<PwaState>(PWA_OFF)
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  return { ...state, update: store.update, install: store.install }
}
