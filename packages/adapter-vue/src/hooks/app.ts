import { onScopeDispose } from "vue"
import { wholeApp } from "hamur/adapter"
import type { AppHooks, AppContext } from "hamur/app"
import { useHeldApp } from "./held-app.ts"

export function useApp(): AppContext {
  return wholeApp(useHeldApp())
}

export function useRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  onScopeDispose(useApp().hooks.hook(name, fn))
}
