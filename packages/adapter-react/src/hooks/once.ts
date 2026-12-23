import { callOnce as callOnceOf } from "hamur/app"
import { useHeldApp } from "./held-app.ts"

export function callOnce(
  key: string,
  fn: () => unknown | Promise<unknown>,
  options?: { mode?: "render" | "navigation" },
): Promise<void> {
  return callOnceOf(useHeldApp(), key, fn, options)
}
