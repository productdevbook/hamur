import { expect, jest, spyOn, test } from "bun:test"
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

test("registration only wakes the symbol lookups still waiting", async () => {
  jest.useFakeTimers()
  const cleared = spyOn(globalThis, "clearTimeout")
  try {
    const expired = registry.get("slow_component").catch(() => "expired")
    jest.advanceTimersByTime(5000)
    const live = registry.get("slow_component")
    jest.advanceTimersByTime(5000)
    expect(await expired).toBe("expired")
    cleared.mockClear()
    registerSymbols({ slow_component: "loaded" })
    expect(cleared).toHaveBeenCalledTimes(1)
    expect(await live).toBe("loaded")
  } finally {
    cleared.mockRestore()
    jest.useRealTimers()
  }
})
