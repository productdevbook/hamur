import type { ShallowRef } from "vue"
import { inject, onScopeDispose, shallowRef, watch } from "vue"
import type { RouteError } from "hamur/adapter"
import { requireApp } from "hamur/adapter"
import type { ErrorPageProps } from "hamur/app"
import { ErrorKey } from "../keys.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"

export function useError(): ShallowRef<RouteError | undefined>
export function useError(): ShallowRef<ErrorPageProps | undefined> {
  const source = inject(ErrorKey, null)
  if (!source) requireApp("useError", HAMUR_E4104)
  const { store, shown } = source
  const initial = shown.value
  const error = shallowRef(store?.get() ?? initial)
  if (store) onScopeDispose(store.subscribe(() => (error.value = store.get() ?? initial)))
  else watch(shown, (next) => (error.value = next), { flush: "sync" })
  return error
}
