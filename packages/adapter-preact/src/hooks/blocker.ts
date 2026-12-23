import { useLayoutEffect, useRef, useState as useLocalState } from "preact/hooks"
import type { Blocker, BlockerStore, ShouldBlock, UseBlockerOptions } from "hamur/adapter"
import { createBlocker } from "hamur/adapter"

export function useBlocker(options: ShouldBlock | UseBlockerOptions): Blocker {
  const store = useRef<BlockerStore | null>(null)
  store.current ??= createBlocker(options)
  store.current.setOptions(options)
  const blocker = store.current
  const [value, setValue] = useLocalState(blocker.get())
  useLayoutEffect(() => {
    const unsubscribe = blocker.subscribe(() => setValue(blocker.get()))
    const stop = blocker.start()
    return () => (stop(), unsubscribe())
  }, [blocker])
  useLayoutEffect(() => blocker.sync())
  return value
}
