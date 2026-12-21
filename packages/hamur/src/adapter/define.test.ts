import { expect, test } from "bun:test"
import { ADAPTER_CONTRACT, defineAdapter } from "./index.ts"

test("defineAdapter returns the same object", () => {
  const adapter = {
    name: "x",
    contract: ADAPTER_CONTRACT,
    extensions: [".x"],
    clientEntry: "a",
    serverEntry: "b",
    peers: [],
  }
  expect(defineAdapter(adapter)).toBe(adapter)
})
