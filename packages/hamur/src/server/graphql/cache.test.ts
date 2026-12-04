import { describe, expect, test } from "bun:test"
import { createLRU } from "./cache.ts"

describe("createLRU", () => {
  test("drops the oldest entry when full", () => {
    const lru = createLRU<string, number>(2)
    lru.set("a", 1)
    lru.set("b", 2)
    lru.set("c", 3)
    expect(lru.get("a")).toBeUndefined()
    expect([lru.get("b"), lru.get("c")]).toEqual([2, 3])
    expect(lru.size).toBe(2)
  })

  test("a hit moves the entry to the end", () => {
    const lru = createLRU<string, number>(2)
    lru.set("a", 1)
    lru.set("b", 2)
    lru.get("a")
    lru.set("c", 3)
    expect(lru.get("b")).toBeUndefined()
    expect(lru.get("a")).toBe(1)
  })

  test("setting a key again replaces it and refreshes it", () => {
    const lru = createLRU<string, number>(2)
    lru.set("a", 1)
    lru.set("b", 2)
    lru.set("a", 10)
    lru.set("c", 3)
    expect(lru.get("a")).toBe(10)
    expect(lru.get("b")).toBeUndefined()
  })

  test("max 0 stores nothing", () => {
    const lru = createLRU<string, number>(0)
    lru.set("a", 1)
    expect(lru.get("a")).toBeUndefined()
    expect(lru.size).toBe(0)
  })

  test("delete and clear", () => {
    const lru = createLRU<string, number>(3)
    lru.set("a", 1)
    lru.set("b", 2)
    expect(lru.delete("a")).toBe(true)
    expect(lru.delete("a")).toBe(false)
    lru.clear()
    expect(lru.size).toBe(0)
  })
})
