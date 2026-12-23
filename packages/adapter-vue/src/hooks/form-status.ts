import { inject, onScopeDispose, shallowReactive } from "vue"
import type { FormStatus } from "hamur/adapter"
import { IDLE_FORM_STATUS } from "hamur/adapter"
import { FormStatusKey } from "../keys.ts"

export function useFormStatus(): Readonly<FormStatus> {
  const store = inject(FormStatusKey, null)
  const status = shallowReactive<FormStatus>({ ...(store ? store.get() : IDLE_FORM_STATUS) })
  if (store) onScopeDispose(store.subscribe(() => Object.assign(status, store.get())))
  return status
}
