import { useLayoutEffect, useRef, useSyncExternalStore } from "react"
import type { Blocker, BlockerStore, ShouldBlock, UseBlockerOptions } from "hamur/adapter"
import { createBlocker } from "hamur/adapter"

export function useBlocker(options: ShouldBlock | UseBlockerOptions): Blocker {
  const store = useRef<BlockerStore | null>(null)
  store.current ??= createBlocker(options)
  store.current.setOptions(options)
  const blocker = store.current
  useLayoutEffect(() => blocker.start(), [blocker])
  useLayoutEffect(() => blocker.sync())
  return useSyncExternalStore(blocker.subscribe, blocker.get, blocker.get)
}
