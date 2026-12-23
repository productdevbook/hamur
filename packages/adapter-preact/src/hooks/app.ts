import { useEffect, useRef } from "preact/hooks"
import type { AppHooks, AppContext } from "hamur/app"
import { wholeApp } from "hamur/adapter"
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
