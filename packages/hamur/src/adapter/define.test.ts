import { expect, test } from "bun:test"
import { defineAdapter } from "./index.ts"

test("defineAdapter returns the same object", () => {
  const adapter = { name: "x", contract: 1, extensions: [".x"], clientEntry: "a", serverEntry: "b", peers: [] }
  expect(defineAdapter(adapter)).toBe(adapter)
})
