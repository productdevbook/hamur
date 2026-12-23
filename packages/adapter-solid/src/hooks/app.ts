import { onCleanup } from "solid-js"
import type { AppHooks, AppContext } from "hamur/app"
import { wholeApp } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useApp(): AppContext {
  return wholeApp(useHeldApp())
}

export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  onCleanup(useApp().hooks.hook(name, fn))
}
