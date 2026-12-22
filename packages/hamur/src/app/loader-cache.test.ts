import { expect, test } from "bun:test"
import { createLoaderCache } from "./loader-cache.ts"

test("an answer loaded before the entry held for its key never replaces it", () => {
  const cache = createLoaderCache()
  const fresh = cache.set("a|[]|", { v: 2 }, [], 200)!
  expect(cache.set("a|[]|", { v: 1 }, [], 100)).toBeUndefined()
  expect(cache.get("a|[]|")).toBe(fresh)
  expect(cache.set("a|[]|", { v: 3 }, [], 300)!.data).toEqual({ v: 3 })
})

test("a history key finds the entry it showed before the latest one of the same key, never one of another key", () => {
  const cache = createLoaderCache()
  const first = cache.set("a|[]|", { v: 1 }, [], 1)!
  cache.show([first], "k1", 1000)
  const other = cache.set("b|[]|", { v: 1 }, [], 2)!
  cache.show([other], "k2", 1000)
  const second = cache.set("a|[]|", { v: 2 }, [], 3)!
  cache.show([second], "k3", 1000)
  expect(cache.get("a|[]|", "k1")).toBe(first)
  expect(cache.get("a|[]|", "k3")).toBe(second)
  expect(cache.get("a|[]|", "k2")).toBe(second)
  expect(cache.get("a|[]|?x=1", "k1")).toBeUndefined()
})

test("drop deletes every entry or those with a matching dependency; a dropped entry is no longer held", () => {
  const cache = createLoaderCache()
  const user = cache.set("a|[]|", 1, ["user"], 1)!
  const cart = cache.set("b|[]|", 2, ["cart"], 1)!
  cache.drop((dependency) => dependency === "user")
  expect(cache.holds(user)).toBe(false)
  expect(cache.get("a|[]|")).toBeUndefined()
  expect(cache.holds(cart)).toBe(true)
  cache.drop()
  expect(cache.size).toBe(0)
})

test("at most `max` entries, the oldest dropped first", () => {
  const cache = createLoaderCache({ max: 2 })
  const a = cache.set("a", 1, [], 1)!
  cache.set("b", 2, [], 2)
  cache.set("c", 3, [], 3)
  expect(cache.holds(a)).toBe(false)
  expect(cache.size).toBe(2)
})

test("with `longest` an entry two pages show is kept for the longer gcTime", async () => {
  const cache = createLoaderCache({ longest: true })
  const entry = cache.set("a", 1, [], 1)!
  cache.show([entry], "k1", 1000)
  cache.show([entry], "k2", 0)
  cache.show([], "k3", 0)
  await Bun.sleep(5)
  expect(cache.holds(entry)).toBe(true)
  cache.drop()
})

test("an entry is deleted gcTime ms after it left the screen, the gcTime of the page that showed it, and kept while it shows again", async () => {
  const cache = createLoaderCache()
  const a = cache.set("a", 1, [], 1)!
  const b = cache.set("b", 2, [], 1)!
  cache.show([a], "k1", 20)
  cache.show([b], "k2", 20)
  cache.show([a], "k3", 20)
  await Bun.sleep(40)
  expect(cache.holds(a)).toBe(true)
  expect(cache.holds(b)).toBe(false)
  cache.show([], undefined, 0)
  await Bun.sleep(5)
  expect(cache.holds(a)).toBe(true)
  await Bun.sleep(30)
  expect(cache.size).toBe(0)
})
