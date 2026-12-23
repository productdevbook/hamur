import { expect, test } from "bun:test"
import { createReadCache } from "./read-cache.ts"

test("an answer loaded before the entry held for its key never replaces it", () => {
  const cache = createReadCache()
  const fresh = cache.set("a", { v: 2 }, 200)!
  expect(cache.set("a", { v: 1 }, 100)).toBeUndefined()
  expect(cache.get("a")).toBe(fresh)
  expect(cache.set("a", { v: 3 }, 300)!.data).toEqual({ v: 3 })
})

test("a history key finds the entry it showed before the latest one of the same key, never one of another key", () => {
  const cache = createReadCache()
  const first = cache.set("a", { v: 1 }, 1)!
  cache.show([first], "k1", 1000)
  const other = cache.set("b", { v: 1 }, 2)!
  cache.show([other], "k2", 1000)
  const second = cache.set("a", { v: 2 }, 3)!
  cache.show([second], "k3", 1000)
  expect(cache.get("a", "k1")).toBe(first)
  expect(cache.get("a", "k3")).toBe(second)
  expect(cache.get("a", "k2")).toBe(second)
  expect(cache.get("a?x=1", "k1")).toBeUndefined()
})

test("drop deletes every entry or those of a matching key", () => {
  const cache = createReadCache()
  cache.set("user", 1, 1)
  const cart = cache.set("cart", 2, 1)!
  cache.drop((key) => key === "user")
  expect(cache.get("user")).toBeUndefined()
  expect(cache.get("cart")).toBe(cart)
  cache.drop()
  expect(cache.size).toBe(0)
})

test("at most `max` entries, the oldest dropped first", () => {
  const cache = createReadCache({ max: 2 })
  cache.set("a", 1, 1)
  cache.set("b", 2, 2)
  cache.set("c", 3, 3)
  expect(cache.get("a")).toBeUndefined()
  expect(cache.size).toBe(2)
})

test("an entry two pages show is kept for the longer gcTime", async () => {
  const cache = createReadCache()
  const entry = cache.set("a", 1, 1)!
  cache.show([entry], "k1", 1000)
  cache.show([entry], "k2", 0)
  cache.show([], "k3", 0)
  await Bun.sleep(5)
  expect(cache.get("a")).toBe(entry)
  cache.drop()
})

test("an entry is deleted gcTime ms after it left the screen, the gcTime of the page that showed it, and kept while it shows again", async () => {
  const cache = createReadCache()
  const a = cache.set("a", 1, 1)!
  const b = cache.set("b", 2, 1)!
  cache.show([a], "k1", 20)
  cache.show([b], "k2", 20)
  cache.show([a], "k3", 20)
  await Bun.sleep(40)
  expect(cache.get("a")).toBe(a)
  expect(cache.get("b")).toBeUndefined()
  cache.show([], undefined, 0)
  await Bun.sleep(5)
  expect(cache.get("a")).toBe(a)
  await Bun.sleep(30)
  expect(cache.size).toBe(0)
})
