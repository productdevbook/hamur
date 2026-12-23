import type { ComputedRef, MaybeRefOrGetter } from "vue"
import { computed, inject, onScopeDispose, shallowRef, toValue } from "vue"
import { optimisticSource } from "hamur/adapter"
import type { PendingRun } from "hamur/app"
import { AppKey } from "../keys.ts"

export function useOptimistic<T, A = PendingRun>(
  value: MaybeRefOrGetter<T>,
  reduce: (current: T, pending: A[]) => T,
): ComputedRef<T> {
  const source = optimisticSource(inject(AppKey, null))
  const pending = shallowRef(source.get())
  onScopeDispose(source.subscribe(() => (pending.value = source.get())))
  return computed(() =>
    pending.value.length ? reduce(toValue(value), pending.value as unknown as A[]) : toValue(value),
  )
}
