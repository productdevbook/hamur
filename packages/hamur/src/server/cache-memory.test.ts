import { afterEach, beforeEach, expect, setSystemTime, spyOn, test } from "bun:test"
import { setEnvValues } from "../runtime/env.ts"
import { stringify, transport } from "../shared/serialize.ts"
import {
  answerLife,
  answerTags,
  cachedHandler,
  cacheLife,
  defineCachedFunction,
  revalidatePath,
  type CachedHandlerOptions,
  type CacheEntry,
  type CachedResponse,
} from "./cache.ts"
import { cacheFetch } from "./fetch-cache.ts"
import { createEvent } from "./event.ts"
import { builtFrom, runHandler } from "./handler.ts"
import { memoryDriver, memoryStore } from "./storage/drivers/memory.ts"
import {
  createStorage,
  mountConfigured,
  mountStorage,
  setStorage,
  unmountStorage,
  useStorage,
  withMountDriver,
} from "./storage/index.ts"

const url = "http://localhost/item"
const reset = () => Promise.all(["cache", "fast"].map(unmountStorage))
beforeEach(async () => {
  await reset()
})
afterEach(async () => {
  setSystemTime()
  await reset()
})

const request = (
  handler: ReturnType<typeof cachedHandler>,
  path = url,
  init?: RequestInit,
  waits?: Promise<unknown>[],
) =>
  runHandler(
    handler,
    createEvent(new Request(path, init), { waitUntil: waits && ((promise) => void waits.push(promise)) }),
  )

test("rotating keys keep distinct binary answers without encoding a fill or decoding a hit", async () => {
  let calls = 0
  const handler = cachedHandler(
    (event) => {
      calls++
      const id = Number(event.url.searchParams.get("id"))
      return new Response(new Uint8Array([0, id >> 8, id & 255, 255]))
    },
    { maxAge: 60 },
  )
  const encode = spyOn(globalThis, "btoa")
  const decode = spyOn(globalThis, "atob")
  try {
    for (let round = 0; round < 2; round++)
      for (let i = 0; i < 1000; i++) {
        const response = await request(handler, url + "?id=" + i)
        expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([0, i >> 8, i & 255, 255]))
      }
    expect(calls).toBe(1000)
    expect(encode).not.toHaveBeenCalled()
    expect(decode).not.toHaveBeenCalled()
  } finally {
    encode.mockRestore()
    decode.mockRestore()
  }
})

test("neither the fill nor hits nor storage readers can change an answer", async () => {
  const start = Date.now()
  setSystemTime(new Date(start))
  const storage = useStorage("cache")
  const events: string[] = []
  const stop = storage.watch((event, key) => {
    if (key.startsWith("handlers:")) events.push(event)
  })
  let calls = 0
  const handler = cachedHandler(
    (event) => {
      cacheLife(event, { maxAge: 10, staleMaxAge: 5 })
      return new Response(new Uint8Array([0, 255, ++calls]), {
        status: 201,
        statusText: "Made",
        headers: { "x-name": "<item>" },
      })
    },
    { maxAge: 60, tags: ["$price"] },
  )
  const read = async () => {
    const event = createEvent(new Request(url))
    const response = await runHandler(handler, event)
    expect([response.status, response.statusText, response.headers.get("x-name")]).toEqual([201, "Made", "<item>"])
    expect(answerLife(event)).toEqual([10, 5, null])
    expect(answerTags(event)).toContain("$price")
    expect(builtFrom(response)).toEqual(new Uint8Array([0, 255, 1]))
    const bytes = builtFrom(response) as Uint8Array
    bytes.fill(7)
    response.headers.delete("x-name")
    answerLife(event)![0] = 1
    answerTags(event)!.length = 0
  }
  await read()
  await read()
  const key = (await storage.getKeys("handlers"))[0]!
  const raw = (await storage.getItemRaw(key))!
  const record = (await storage.getItem<CacheEntry<CachedResponse>>(key))!
  expect(new TextDecoder().decode(raw)).toBe(stringify(record))
  expect(await storage.getMeta(key)).toEqual({ mtime: new Date(start), size: raw.byteLength, expires: start + 15000 })
  const batch = await storage.getItems<CacheEntry<CachedResponse>>([key, key])
  expect(batch.map((item) => item.value)).toEqual([record, record])
  batch[0]!.value!.value.body.fill(5)
  record.value.headers[0]![1] = "changed"
  record.tags!.length = 0
  record.life![0] = 0
  raw.fill(0)
  await read()
  expect(calls).toBe(1)
  await storage.setMeta(key, { owner: "inventory" })
  const replacement = batch[1]!.value!
  replacement.value.body[2] = 9
  await storage.setItemRaw(key, new TextEncoder().encode(stringify(replacement)))
  expect(builtFrom(await request(handler))).toEqual(new Uint8Array([0, 255, 9]))
  await storage.clear("handlers")
  expect(await storage.getKeys("handlers")).toEqual([])
  await request(handler)
  expect(calls).toBe(2)
  expect(events).toEqual(["update", "update", "update", "remove", "update"])
  stop()
})

test("a record is charged for its own bytes and metadata and evicted with the oldest write", async () => {
  const store = memoryStore({ maxBytes: 6000 })
  const entry = {
    mtime: 1,
    value: { status: 200, statusText: "", headers: [["x", "abc"]], body: new Uint8Array(4096) },
    tags: [["item", 1, 1]],
  } satisfies CacheEntry<CachedResponse>
  await store.write("a", entry, undefined)
  const charged = store.driver.bytes
  expect(charged).toBeGreaterThan(entry.value.body.length)
  expect(charged).toBeLessThan((await store.driver.getItem("a"))!.length)
  await store.write("b", entry, undefined)
  expect(await store.driver.getKeys("")).toEqual(["b"])
  expect(store.driver.bytes).toBe(charged)
  entry.value.headers[0]![1] = "x".repeat(3000)
  await store.write("b", entry, undefined)
  expect(store.driver.bytes).toBe(0)
  expect(store.read("b")).toBeUndefined()
})

test("a mutable cart and a validator attached after a fill each see a fresh graph", async () => {
  const cart = defineCachedFunction(() => ["first"], { maxAge: 60 })
  await cart()
  const items = await cart()
  items.push("second")
  expect(await cart()).toEqual(["first"])
  const options: CachedHandlerOptions = { maxAge: 60 }
  const handler = cachedHandler(() => "a", options)
  await request(handler)
  options.validate = ({ value, tags }) => {
    expect(value.body[0]).toBe(97)
    value.body[0] = 98
    tags!.length = 0
    return true
  }
  expect(await (await request(handler)).text()).toBe("b")
  expect(await (await request(handler)).text()).toBe("b")
  delete options.validate
  expect(await (await request(handler)).text()).toBe("a")
})

test("a later reducer cannot change the stored bytes and a new fill uses the installed codec", async () => {
  const handler = cachedHandler(() => "ok", { maxAge: 60 })
  await request(handler)
  const storage = useStorage("cache")
  const key = (await storage.getKeys("handlers"))[0]!
  const raw = await storage.getItemRaw(key)
  let calls = 0
  transport.reducers.set("RecordTest", (value) => {
    if (value instanceof Uint8Array) calls++
    return false
  })
  try {
    expect(await storage.getItemRaw(key)).toEqual(raw)
    expect(await (await request(handler)).text()).toBe("ok")
    expect(calls).toBe(0)
    await request(handler, url + "?new")
    expect(calls).toBe(1)
  } finally {
    transport.reducers.delete("RecordTest")
  }
})

test("a storage override, driver override and same-name replacements remain authoritative", async () => {
  let calls = 0
  const handler = cachedHandler(() => String(++calls), { maxAge: 60 })
  const read = async () => (await request(handler)).text()
  expect(await read()).toBe("1")
  const storage = useStorage("cache")
  const item = spyOn(storage, "getItem")
  try {
    expect(await read()).toBe("1")
    expect(item).toHaveBeenCalledTimes(1)
  } finally {
    item.mockRestore()
  }
  await withMountDriver("cache", async (driver) => {
    const get = spyOn(driver, "getItem")
    try {
      expect(await read()).toBe("1")
      expect(get).toHaveBeenCalled()
    } finally {
      get.mockRestore()
    }
  })
  const write = spyOn(storage, "setItem")
  try {
    await request(handler, url + "?mode=new")
    expect(write).toHaveBeenCalledTimes(1)
  } finally {
    write.mockRestore()
  }
  const driver = memoryDriver()
  mountStorage("cache", driver)
  expect(await read()).toBe("3")
  setStorage("cache", createStorage(memoryDriver()), driver)
  expect(await read()).toBe("4")
  expect(await read()).toBe("4")
})

test("an entry read through a slower tier backfills the original bytes with the remaining lifetime", async () => {
  const start = Date.now()
  setSystemTime(new Date(start))
  let calls = 0
  const produce = () => String(++calls)
  await request(cachedHandler(produce, { maxAge: 10, swr: false }))
  const slow = useStorage("cache")
  const key = (await slow.getKeys("handlers"))[0]!
  const fast = mountStorage("fast", memoryDriver())
  const waits: Promise<unknown>[] = []
  setSystemTime(new Date(start + 3000))
  const handler = cachedHandler(produce, { maxAge: 10, swr: false, base: ["fast", "cache"] })
  expect(await (await request(handler, url, {}, waits)).text()).toBe("1")
  await Promise.all(waits)
  expect(await fast.getItemRaw(key)).toEqual(await slow.getItemRaw(key))
  expect((await fast.getMeta(key)).expires).toBe(start + 10000)
})

test("a matching validator and HEAD keep separate entries and path revalidation reaches both", async () => {
  let calls = 0
  const handler = cachedHandler(() => String(++calls), { maxAge: 60 })
  for (const method of ["GET", "HEAD"]) {
    const first = await request(handler, url, { method })
    const etag = first.headers.get("etag")!
    const reply = await request(handler, url, { method, headers: { "if-none-match": etag } })
    expect(reply.status).toBe(304)
    expect(reply.body).toBeNull()
  }
  expect(calls).toBe(2)
  await revalidatePath("/item")
  for (const method of ["GET", "HEAD"]) await request(handler, url, { method })
  expect(calls).toBe(4)
})

test("an invalidation during a stale refresh wins over the late response", async () => {
  const start = Date.now()
  setSystemTime(new Date(start))
  const gate = Promise.withResolvers<void>()
  const started = Promise.withResolvers<void>()
  const waits: Promise<unknown>[] = []
  let calls = 0
  const handler = cachedHandler(
    async () => {
      const id = ++calls
      if (id === 2) {
        started.resolve()
        await gate.promise
      }
      return String(id)
    },
    { maxAge: 1 },
  )
  await request(handler)
  setSystemTime(new Date(start + 2000))
  expect(await (await request(handler, url, {}, waits)).text()).toBe("1")
  await started.promise
  await handler.invalidate(url)
  gate.resolve()
  await Promise.all(waits)
  expect(await (await request(handler)).text()).toBe("3")
})

test("expire keeps a record and a failed refresh can rescue it only until the storage deadline", async () => {
  const start = Date.now()
  setSystemTime(new Date(start))
  let calls = 0
  const handler = cachedHandler(
    () => {
      if (++calls === 2) throw new Error("offline")
      return String(calls)
    },
    { maxAge: 1, swr: false, staleIfError: 4, statusHeader: true },
  )
  const storage = useStorage("cache")
  await request(handler)
  const key = (await storage.getKeys("handlers"))[0]!
  await storage.setMeta(key, { owner: "inventory" })
  setSystemTime(new Date(start + 500))
  const encode = spyOn(globalThis, "btoa")
  const decode = spyOn(globalThis, "atob")
  const errors = spyOn(console, "error").mockImplementation(() => {})
  try {
    await handler.expire(url)
    const rescued = await request(handler)
    expect(await rescued.text()).toBe("1")
    expect(rescued.headers.get("x-hamur-cache")).toBe("STALE")
    expect(encode).not.toHaveBeenCalled()
    expect(decode).not.toHaveBeenCalled()
  } finally {
    encode.mockRestore()
    decode.mockRestore()
    errors.mockRestore()
  }
  expect(await storage.getMeta(key)).toMatchObject({ owner: "inventory", expires: start + 5500 })
  setSystemTime(new Date(start + 5500))
  expect(await storage.hasItem(key)).toBe(false)
  expect(await (await request(handler)).text()).toBe("3")
})

test("a hidden validator still runs and cannot mutate a later answer", async () => {
  let validations = 0
  const options = new Proxy(
    { maxAge: 60 },
    {
      get(target, key, receiver) {
        if (key !== "validate") return Reflect.get(target, key, receiver)
        return (entry: CacheEntry<CachedResponse>) => {
          validations++
          expect(entry.value.body[0]).toBe(97)
          entry.value.body[0] = 98
          return true
        }
      },
    },
  )
  const handler = cachedHandler(() => "a", options)
  await request(handler)
  for (let i = 0; i < 2; i++) expect(await (await request(handler)).text()).toBe("b")
  expect(validations).toBe(2)
})

test("buffered fetch callers can edit their own bytes and header pairs", async () => {
  let calls = 0
  for (let i = 0; i < 3; i++) {
    const answer = await cacheFetch({
      method: "GET",
      url,
      headers: new Headers(),
      event: undefined,
      path: undefined,
      options: { maxAge: 60 },
      run: async () => new Response(new Uint8Array([++calls]), { headers: { "x-item": "a" } }),
    })
    if (answer instanceof Response) throw new Error("expected a buffered answer")
    expect(answer.bytes).toEqual(new Uint8Array([1]))
    expect(answer.headers).toEqual([["x-item", "a"]])
    answer.headers[0]![1] = "b"
    answer.bytes!.fill(0)
  }
  expect(calls).toBe(1)
})

test("encrypted handler answers go through the configured driver", async () => {
  setEnvValues({ TEST_KEY: "x".repeat(32) })
  try {
    const driver = memoryDriver()
    const storage = mountConfigured("fast", { encrypt: { "~env": "TEST_KEY" } }, () => driver)
    let calls = 0
    const handler = cachedHandler(() => String(++calls), { maxAge: 60, base: "fast" })
    await request(handler)
    const key = (await storage.getKeys("handlers"))[0]!
    expect(await driver.getItem(key)).not.toEqual(await storage.getItemRaw(key))
    expect(await (await request(handler)).text()).toBe("1")
    await driver.removeItem(key)
    expect(await (await request(handler)).text()).toBe("2")
  } finally {
    setEnvValues({})
  }
})

test("a batch overwrite discards the record and an invalid stored body misses", async () => {
  let calls = 0
  const handler = cachedHandler(() => String(++calls), { maxAge: 60 })
  await request(handler)
  const storage = useStorage("cache")
  const key = (await storage.getKeys("handlers"))[0]!
  const entry = (await storage.getItem<CacheEntry<CachedResponse>>(key))!
  await storage.setItems([{ key, value: { ...entry, value: { ...entry.value, body: "invalid" } } }])
  expect(await (await request(handler)).text()).toBe("2")
  await expect(storage.increment(key)).rejects.toThrow("needs an integer value (got an object)")
  expect(await (await request(handler)).text()).toBe("2")
})
