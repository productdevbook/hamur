import { useEffect, useRef } from "react"
import { wholeApp } from "hamur/adapter"
import type { AppContext, AppHooks } from "hamur/app"
import { useHeldApp } from "./held-app.ts"

export function useApp(): AppContext {
  return wholeApp(useHeldApp())
}

export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  const app = useApp()
  const latest = useRef(fn)
  latest.current = fn
  useEffect(
    () =>
      app.hooks.hook(name, ((...args: unknown[]) =>
        (latest.current as (...rest: unknown[]) => unknown)(...args)) as AppHooks[K]),
    [app, name],
  )
}
