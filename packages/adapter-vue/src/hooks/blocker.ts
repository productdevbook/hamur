import type { ShallowRef } from "vue"
import { shallowRef, watchEffect } from "vue"
import type { Blocker, ShouldBlock, UseBlockerOptions } from "hamur/adapter"
import { createBlocker } from "hamur/adapter"
import { whileMounted } from "./shared.ts"

export function useBlocker(options: ShouldBlock | UseBlockerOptions): Readonly<ShallowRef<Blocker>> {
  const store = createBlocker(options)
  const value = shallowRef(store.get())
  whileMounted(() => {
    const unsubscribe = store.subscribe(() => void (value.value = store.get()))
    const stop = store.start()
    const stopSync = watchEffect(() => store.sync())
    return () => (stopSync(), stop(), unsubscribe())
  })
  return value
}
