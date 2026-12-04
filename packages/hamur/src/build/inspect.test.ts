import { expect, test } from "bun:test"
import type { HamurContext } from "./context.ts"
import { enableInspect, inspectStoreOf } from "./transforms.ts"

test("a context records nothing until enableInspect, and asking twice gives the same store", () => {
  const hamur = {} as HamurContext
  expect(inspectStoreOf(hamur)).toBeUndefined()
  const store = enableInspect(hamur)
  expect(enableInspect(hamur)).toBe(store)
  expect(inspectStoreOf(hamur)).toBe(store)
  expect(inspectStoreOf({} as HamurContext)).toBeUndefined()
})
