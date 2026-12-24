import { useContext, useSyncExternalStore } from "react"
import type { FormStatus } from "hamur/adapter"
import { IDLE_FORM_STATUS } from "hamur/adapter"
import { FormStatusContext } from "../contexts.ts"
import { noopSubscribe } from "./shared.ts"

export function useFormStatus(): FormStatus {
  const store = useContext(FormStatusContext)
  return useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    store ? store.get : () => IDLE_FORM_STATUS,
    () => IDLE_FORM_STATUS,
  )
}
