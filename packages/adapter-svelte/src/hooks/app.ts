import { onDestroy } from "svelte"
import type { AppHooks, AppContext } from "hamur/app"
import { wholeApp } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useApp(): AppContext {
  return wholeApp(useHeldApp())
}

export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  onDestroy(useApp().hooks.hook(name, fn))
}
