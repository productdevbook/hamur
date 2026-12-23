import { onMount } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import type { Blocker, ShouldBlock, UseBlockerOptions } from "hamur/adapter"
import { createBlocker } from "hamur/adapter"
import { watch } from "../effect.svelte.ts"

export function useBlocker(options: ShouldBlock | UseBlockerOptions): Blocker {
  const store = createBlocker(options)
  const subscribe = createSubscriber((update) => store.subscribe(update))
  onMount(() => store.start())
  watch(() => store.sync())
  return {
    get state() {
      subscribe()
      return store.get().state
    },
    get location() {
      subscribe()
      return store.get().location
    },
    proceed: () => store.get().proceed(),
    reset: () => store.get().reset(),
  }
}
