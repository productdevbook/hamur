import { expect, test } from "bun:test"
import { registerSymbols } from "./dev.ts"

const registry = (globalThis as unknown as { __hamurQwik: { get(symbol: string): Promise<unknown> } }).__hamurQwik

test("a symbol registered again keeps the segment the page registered first", async () => {
  const first = () => "first"
  registerSymbols({ again_component_x1: first })
  registerSymbols({ again_component_x1: () => "second" })
  expect(await registry.get("again_component_x1")).toBe(first)
})

test("a symbol asked for before its module registered it resolves with the first registration", async () => {
  const pending = registry.get("later_component_x2")
  const first = () => "first"
  registerSymbols({ later_component_x2: first })
  registerSymbols({ later_component_x2: () => "second" })
  expect(await pending).toBe(first)
})
