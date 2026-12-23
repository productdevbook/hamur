import { getContext } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import type { FormStatus, FormStatusStore } from "hamur/adapter"
import { IDLE_FORM_STATUS } from "hamur/adapter"
import { FORM_STATUS_KEY } from "../contexts.ts"

export function useFormStatus(): Readonly<FormStatus> {
  const store = getContext<FormStatusStore | null | undefined>(FORM_STATUS_KEY)
  const subscribe = createSubscriber((update) => store?.subscribe(update))
  const read = () => {
    subscribe()
    return store ? store.get() : IDLE_FORM_STATUS
  }
  return {
    get pending() {
      return read().pending
    },
    get data() {
      return read().data
    },
    get action() {
      return read().action
    },
  }
}
