import type { Accessor } from "solid-js"
import { createSignal, onSettled } from "solid-js"
import type { Blocker, ShouldBlock, UseBlockerOptions } from "hamur/adapter"
import { createBlocker } from "hamur/adapter"

export function useBlocker(options: ShouldBlock | UseBlockerOptions): Accessor<Blocker> {
  const store = createBlocker(options)
  const [value, setValue] = createSignal(store.get())
  onSettled(() => {
    const unsubscribe = store.subscribe(() => setValue(() => store.get()))
    const stop = store.start()
    store.sync()
    return () => {
      unsubscribe()
      stop()
    }
  })
  return value
}
