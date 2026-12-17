import { expect, test } from "bun:test"
import type { NavigationFailure } from "hamur/adapter"
import type { QwikRouter } from "./router-api.ts"
import type { QwikSetSearch } from "./routing.tsx"

test("navigate, replace and the setter of useSearch resolve to a NavigationFailure or undefined; navigate takes block", () => {
  type Result = Promise<NavigationFailure | undefined>
  const typed = (router: QwikRouter, set: QwikSetSearch): Result[] => [
    router.navigate("/x", { block: false }),
    router.replace("/x"),
    set({ page: 2 }),
  ]
  expect(typeof typed).toBe("function")
})
