import { afterEach, beforeEach, expect, test } from "bun:test"
import { defineCachedFunction, cachedHandler, providerMount, revalidateTag, sha256 } from "./cache.ts"
import { createEvent } from "./event.ts"
import { runHandler, type EventHandler } from "./handler.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage, unmountStorage, useStorage, type StorageDriver } from "./storage/index.ts"

const PROVIDERS = ["cache:pages", "cache:handlers", "cache:functions", "cache:tags"] as const

beforeEach(() => void mountStorage("cache", memoryDriver()))
afterEach(() => Promise.all(PROVIDERS.map(unmountStorage)))

let runs = 0
const keysOf = (mount: string) => useStorage(mount).getKeys("")
const get = (handler: EventHandler, path: string) =>
  runHandler(handler, createEvent(new Request(`http://localhost${path}`)))

function recording(): { driver: StorageDriver; sets: string[] } {
  const inner = memoryDriver()
  const sets: string[] = []
  return {
    sets,
    driver: {
      getItem: (key) => inner.getItem(key),
      setItem: (key, value, expires) => (sets.push(key), inner.setItem(key, value, expires)),
      hasItem: (key) => inner.hasItem(key),
      removeItem: (key) => inner.removeItem(key),
      getKeys: (prefix) => inner.getKeys(prefix),
      clear: (prefix) => inner.clear(prefix),
      increment: (key, by, expires) => inner.increment!(key, by, expires),
    },
  }
}

test("with no provider mounted, function, handler and tag index entries stay on cache under their keys", async () => {
  const fn = defineCachedFunction(async (n: number) => n, { maxAge: 60, tags: ["fn"] })
  const handler = cachedHandler(() => String(++runs), { maxAge: 60 })
  expect(await fn(1)).toBe(1)
  await get(handler, "/none")
  await revalidateTag("fn")
  const keys = await keysOf("cache")
  const [prefix] = await handler.resolveKeys("http://localhost/none")
  expect(keys).toContain((await fn.resolveKeys(1))[0]!)
  expect(keys.some((key) => key.startsWith(`${prefix!}:`))).toBe(true)
  expect(keys).toContain(`tags:${await sha256("fn")}`)
  expect(PROVIDERS.map(providerMount)).toEqual(["cache", "cache", "cache", "cache"])
})

test("cache:functions holds defineCachedFunction entries; expire and invalidate reach them there; handlers stay on cache", async () => {
  mountStorage("cache:functions", memoryDriver())
  let calls = 0
  const fn = defineCachedFunction(async (n: number) => (calls++, n), { maxAge: 60 })
  const handler = cachedHandler(() => String(++runs), { maxAge: 60 })
  await fn(1)
  await get(handler, "/functions")
  const [key] = await fn.resolveKeys(1)
  expect(await keysOf("cache:functions")).toEqual([key!])
  expect((await keysOf("cache")).filter((item) => !item.startsWith("tags:")).map((item) => item.split(":")[0])).toEqual(
    ["handlers"],
  )
  await fn.expire(1)
  expect(await useStorage("cache:functions").getItem(key!)).toMatchObject({ value: 1, expired: true })
  await fn.invalidate(1)
  expect(await keysOf("cache:functions")).toEqual([])
  await fn(1)
  expect(calls).toBe(2)
})

test("cache:handlers holds cachedHandler entries; invalidate and expire reach them there; functions stay on cache", async () => {
  mountStorage("cache:handlers", memoryDriver())
  let calls = 0
  const handler = cachedHandler(() => String(++calls), { maxAge: 60 })
  const fn = defineCachedFunction(async () => "f", { maxAge: 60 })
  expect(await (await get(handler, "/h")).text()).toBe("1")
  await fn()
  const [prefix] = await handler.resolveKeys("http://localhost/h")
  const stored = (await keysOf("cache:handlers")).filter((item) => item.startsWith("handlers:"))
  expect(stored).toHaveLength(1)
  expect(stored[0]!.startsWith(`${prefix!}:`)).toBe(true)
  expect((await keysOf("cache")).filter((item) => !item.startsWith("tags:")).map((item) => item.split(":")[0])).toEqual(
    ["functions"],
  )
  await handler.expire("http://localhost/h")
  expect(await useStorage("cache:handlers").getItem(stored[0]!)).toMatchObject({ expired: true })
  await handler.invalidate("http://localhost/h")
  expect(await useStorage("cache:handlers").getKeys("handlers")).toEqual([])
  expect(await (await get(handler, "/h")).text()).toBe("2")
})

test("cache:tags holds the tag index, and revalidateTag reaches an entry on another provider through it", async () => {
  mountStorage("cache:tags", memoryDriver())
  mountStorage("cache:functions", memoryDriver())
  let calls = 0
  const fn = defineCachedFunction(async () => ++calls, { maxAge: 60, tags: ["posts"] })
  expect(await fn()).toBe(1)
  await revalidateTag("posts")
  expect(await keysOf("cache:tags")).toContain(`tags:${await sha256("posts")}`)
  expect(await keysOf("cache")).toEqual([])
  expect(await fn()).toBe(2)
})

test("a test driver on cache:handlers records the set of a cached handler", async () => {
  const { driver, sets } = recording()
  mountStorage("cache:handlers", driver)
  const handler = cachedHandler(() => "x", { maxAge: 60 })
  await get(handler, "/recorded")
  const [prefix] = await handler.resolveKeys("http://localhost/recorded")
  expect(sets.filter((key) => key.startsWith("handlers:"))).toHaveLength(1)
  expect(sets.find((key) => key.startsWith("handlers:"))!.startsWith(`${prefix!}:`)).toBe(true)
})

test("a provider useStorage made in memory for an unknown name is not a provider: entries stay on cache", async () => {
  expect(await useStorage("cache:functions").getKeys("")).toEqual([])
  const fn = defineCachedFunction(async () => "v", { maxAge: 60 })
  await fn()
  expect(providerMount("cache:functions")).toBe("cache")
  expect(await keysOf("cache")).toEqual(await fn.resolveKeys())
  expect(await keysOf("cache:functions")).toEqual([])
})

test("a provider mounted at run time takes over from cache for the next call", async () => {
  const fn = defineCachedFunction(async (n: number) => n, { maxAge: 60 })
  await fn(1)
  mountStorage("cache:functions", memoryDriver())
  await fn(2)
  expect(await keysOf("cache")).toEqual(await fn.resolveKeys(1))
  expect(await keysOf("cache:functions")).toEqual(await fn.resolveKeys(2))
})

test("a base option wins over the provider", async () => {
  mountStorage("cache:functions", memoryDriver())
  mountStorage("cache-provider-own", memoryDriver())
  try {
    const fn = defineCachedFunction(async () => "v", { maxAge: 60, base: "cache-provider-own" })
    await fn()
    expect(await keysOf("cache-provider-own")).toEqual(await fn.resolveKeys())
    expect(await keysOf("cache:functions")).toEqual([])
  } finally {
    await unmountStorage("cache-provider-own")
  }
})
