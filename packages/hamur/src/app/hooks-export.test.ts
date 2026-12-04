import { expect, test } from "bun:test"
import type { AppContext, AppHooks, Hooks } from "./index.ts"
import type { Hooks as KitHooks } from "../kit/index.ts"

test("hamur/app and hamur/kit export Hooks, the type of AppContext.hooks", () => {
  const same: AppContext["hooks"] extends Hooks<AppHooks>
    ? Hooks<AppHooks> extends AppContext["hooks"]
      ? true
      : false
    : false = true
  const kit: KitHooks<AppHooks> extends Hooks<AppHooks> ? true : false = true
  expect(same && kit).toBe(true)
})
