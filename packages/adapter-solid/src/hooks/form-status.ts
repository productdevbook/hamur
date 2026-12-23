import type { Accessor } from "solid-js"
import { useContext } from "solid-js"
import type { FormStatus } from "hamur/adapter"
import { IDLE_FORM_STATUS } from "hamur/adapter"
import { FormStatusContext } from "../contexts.ts"
import { external } from "./shared.ts"

export function useFormStatus(): {
  pending: Accessor<boolean>
  data: Accessor<FormData | null>
  action: Accessor<string | null>
} {
  const store = useContext(FormStatusContext)
  const status: Accessor<FormStatus> = store ? external(store.get, store.subscribe) : () => IDLE_FORM_STATUS
  return { pending: () => status().pending, data: () => status().data, action: () => status().action }
}
