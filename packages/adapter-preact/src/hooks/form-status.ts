import { useContext, useEffect, useState as useLocalState } from "preact/hooks"
import type { FormStatus } from "hamur/adapter"
import { IDLE_FORM_STATUS } from "hamur/adapter"
import { FormStatusContext } from "../contexts.ts"

export function useFormStatus(): FormStatus {
  const store = useContext(FormStatusContext)
  const [status, setStatus] = useLocalState(store ? store.get() : IDLE_FORM_STATUS)
  useEffect(() => {
    if (!store) return
    setStatus(store.get())
    return store.subscribe(() => setStatus(store.get()))
  }, [store])
  return status
}
