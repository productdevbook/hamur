import { afterEach, beforeEach, expect, setSystemTime, spyOn, test } from "bun:test"
import { setEnvValues } from "../runtime/env.ts"
import { defineCachedFunction, revalidateTag, sha256 } from "./cache.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import {
  createStorage,
  memoryCounters,
  mountConfigured,
  mountStorage,
  setStorage,
  unmountStorage,
  useStorage,
  withMountDriver,
} from "./storage/index.ts"

const reset = async () => {
  await Promise.all(["cache", "cache:tags", "version-entries"].map(unmountStorage))
}
beforeEach(reset)
afterEach(async () => {
  setSystemTime()
  await reset()
})

test("private counter batches normalize keys and see increments, removals and expiry at the boundary", async () => {
  const start = Date.now()
  setSystemTime(new Date(start))
  const storage = useStorage("cache")
  await storage.setItem("a:b", 4, { ttl: 1 })
  await storage.increment("a/b:stale")
  const keys = ["a/b", "a\\b:stale", "missing"]
  expect(memoryCounters("cache", keys)).toEqual([4, 1, undefined])
  await storage.increment("a:b")
  await storage.removeItem("a:b:stale")
  expect(memoryCounters("cache", keys)).toEqual([5, undefined, undefined])
  setSystemTime(new Date(start + 1000))
  expect(memoryCounters("cache", keys)).toEqual([undefined, undefined, undefined])
  expect(() => memoryCounters("cache", ["a$"])).toThrow()
  expect(() => memoryCounters("cache", ["a/../b"])).toThrow()
  expect(memoryCounters("cache", Array(17).fill("a"))).toBeUndefined()
})

test("noncanonical and corrupt counters still go through the storage parser", async () => {
  const storage = useStorage("cache")
  const key = "tags:" + (await sha256("posts"))
  let calls = 0
  const read = defineCachedFunction(() => ++calls, { base: "version-entries", maxAge: 60, tags: ["posts"] })
  expect(await read()).toBe(1)
  const version = await storage.getItem(key)
  await storage.setItemRaw(key, new TextEncoder().encode(String(version) + ".0"))
  expect(memoryCounters("cache", [key])).toBeUndefined()
  expect(await read()).toBe(1)
  await storage.setItemRaw(key, new TextEncoder().encode("{"))
  expect(memoryCounters("cache", [key])).toBeUndefined()
  await expect(storage.getItems([key])).rejects.toThrow(SyntaxError)
  const errors = spyOn(console, "error").mockImplementation(() => {})
  try {
    expect(await read()).toBe(2)
    expect(errors).toHaveBeenCalled()
  } finally {
    errors.mockRestore()
  }
})

test("a counter evicted while the answer remains forces a miss", async () => {
  const storage = useStorage("cache")
  let calls = 0
  const read = defineCachedFunction(() => ++calls, { base: "version-entries", maxAge: 60, tags: ["bread"] })
  expect(await read()).toBe(1)
  await storage.setItems(Array.from({ length: 10_000 }, (_, i) => ({ key: String(i), value: i })))
  expect(await storage.getKeys("tags")).toEqual([])
  expect(await read()).toBe(2)
})

test("a revalidation during a fill on the implicit mount prevents the late write", async () => {
  const started = Promise.withResolvers<void>()
  const gate = Promise.withResolvers<void>()
  let calls = 0
  const read = defineCachedFunction(
    async () => {
      started.resolve()
      await gate.promise
      return ++calls
    },
    { maxAge: 60, tags: ["posts"] },
  )
  const pending = read()
  await started.promise
  await revalidateTag("posts")
  gate.resolve()
  expect(await pending).toBe(1)
  expect(await read()).toBe(2)
  expect(await read()).toBe(2)
})

test("a replaced batch method, a driver override and a replacement mount keep control of version reads", async () => {
  const storage = useStorage("cache")
  let calls = 0
  const read = defineCachedFunction(() => ++calls, { base: "version-entries", maxAge: 60, tags: ["posts"] })
  expect(await read()).toBe(1)
  const batch = spyOn(storage, "getItems")
  try {
    expect(await read()).toBe(1)
    expect(batch).toHaveBeenCalledTimes(1)
  } finally {
    batch.mockRestore()
  }
  await withMountDriver("cache", async (driver) => {
    const item = spyOn(driver, "getItem")
    try {
      expect(await read()).toBe(1)
      expect(item).toHaveBeenCalledTimes(2)
    } finally {
      item.mockRestore()
    }
  })
  const supplied = memoryDriver()
  mountStorage("cache", supplied)
  expect(await read()).toBe(2)
  expect(memoryCounters("cache", ["posts"])).toBeUndefined()
  const custom = createStorage(memoryDriver())
  setStorage("cache", custom, supplied)
  expect(await read()).toBe(3)
  expect(await read()).toBe(3)
})

test("encrypted versions are read through the configured storage", async () => {
  setEnvValues({ TEST_KEY: "x".repeat(32) })
  try {
    const storage = mountConfigured("cache", { encrypt: { "~env": "TEST_KEY" } }, () => memoryDriver())
    await storage.setItem("a", 9)
    expect(memoryCounters("cache", ["a"])).toBeUndefined()
    expect(await storage.getItems(["a"])).toEqual([{ key: "a", value: 9 }])
  } finally {
    setEnvValues({})
  }
})
