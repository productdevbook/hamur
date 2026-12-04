import { expect, test } from "bun:test"
import { bundleLine } from "./collections.ts"

test("the size line names each collection in MB, sorted", () => {
  expect(bundleLine({ mdi: 4.1 * 1024 * 1024, lucide: 0.9 * 1024 * 1024 })).toBe(
    "[icon] server bundle: lucide 0.9 MB, mdi 4.1 MB",
  )
  expect(bundleLine({})).toBeUndefined()
})
