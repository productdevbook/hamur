import { expect, test } from "bun:test"
import type { DataResult } from "./data.ts"
import {
  canAutoPrefetch,
  createDataCache,
  createHeldPayloads,
  createPrefetchQueue,
  prefetchAttribute,
  prefetchDelayOf,
  prefetchMode,
} from "./prefetch.ts"

const data = (value: unknown): DataResult => ({ type: "data", data: { page: value } })

test("prefetchMode reads a space-separated list", () => {
  const off = { hover: false, visible: false, tap: false, render: false }
  expect(prefetchMode("hover visible")).toEqual({ ...off, hover: true, visible: true })
  expect(prefetchMode("visible")).toEqual({ ...off, visible: true })
  expect(prefetchMode("hover")).toEqual({ ...off, hover: true })
  expect(prefetchMode("tap")).toEqual({ ...off, tap: true })
  expect(prefetchMode("hover render")).toEqual({ ...off, hover: true, render: true })
  expect(prefetchMode("none")).toEqual(off)
  expect(prefetchMode("false")).toEqual(off)
  const fallback = { hover: true, visible: true, tap: true, render: false }
  expect(prefetchMode(null)).toEqual(fallback)
  expect(prefetchMode("")).toEqual(fallback)
  expect(prefetchMode("yes")).toEqual(fallback)
})

test("prefetchAttribute renders the trigger list", () => {
  expect(prefetchAttribute({})).toBe("hover visible tap")
  expect(prefetchAttribute({ prefetchOn: "interaction" })).toBe("hover")
  expect(prefetchAttribute({ prefetchOn: "visibility" })).toBe("visible")
  expect(prefetchAttribute({ prefetchOn: { visibility: true, interaction: true } })).toBe("hover visible")
  expect(prefetchAttribute({ prefetchOn: { visibility: true } })).toBe("visible")
  expect(prefetchAttribute({ prefetchOn: {} })).toBe("none")
  expect(prefetchAttribute({ prefetch: true })).toBe("hover visible tap")
  expect(prefetchAttribute({ prefetch: false })).toBe("none")
  expect(prefetchAttribute({ prefetch: "hover" as never })).toBe("hover visible tap")
  expect(prefetchAttribute({ prefetchOn: "tap" })).toBe("tap")
  expect(prefetchAttribute({ prefetchOn: "render" })).toBe("render")
  expect(prefetchAttribute({ prefetchOn: { interaction: true, tap: true, render: true } })).toBe("hover tap render")
  expect(prefetchAttribute({ prefetch: false, prefetchOn: "render" })).toBe("none")
})

test("prefetchDelayOf reads milliseconds and falls back to 0", () => {
  expect(prefetchDelayOf("50")).toBe(50)
  expect(prefetchDelayOf(null)).toBe(0)
  expect(prefetchDelayOf("")).toBe(0)
  expect(prefetchDelayOf("-5")).toBe(0)
  expect(prefetchDelayOf("soon")).toBe(0)
})

test("a fresh entry is loaded once and handed out once", async () => {
  const cache = createDataCache()
  let loads = 0
  const load = async () => data(++loads)
  cache.prefetch("/a", load)
  cache.prefetch("/a", load)
  expect(loads).toBe(1)
  expect(await cache.take("/a")).toEqual(data(1))
  expect(cache.take("/a")).toBeUndefined()
})

test("an entry expires after 30 seconds", async () => {
  let clock = 0
  const cache = createDataCache({ now: () => clock })
  let loads = 0
  const load = async () => data(++loads)
  cache.prefetch("/a", load)
  clock = 29_999
  cache.prefetch("/a", load)
  expect(loads).toBe(1)
  clock = 30_000
  expect(cache.take("/a")).toBeUndefined()
  cache.prefetch("/a", load)
  expect(loads).toBe(2)
})

test("an entry lives for the page's staleTime when that is longer than 30 seconds, and is still used once", async () => {
  let clock = 0
  const cache = createDataCache({ now: () => clock })
  cache.prefetch("/long", async (keepFor) => (keepFor(300_000), data(1)))
  cache.prefetch("/short", async (keepFor) => (keepFor(1_000), data(2)))
  cache.prefetch("/none", async () => data(3))
  await Promise.resolve()
  clock = 29_999
  expect(cache.sentAt("/short")).toBe(0)
  clock = 31_000
  expect(cache.take("/short")).toBeUndefined()
  expect(cache.take("/none")).toBeUndefined()
  expect(cache.ready("/long")).toBe(true)
  expect(await cache.take("/long")).toEqual(data(1))
  expect(cache.take("/long")).toBeUndefined()
  cache.prefetch("/long", async (keepFor) => (keepFor(300_000), data(4)))
  clock = 331_000
  expect(cache.take("/long")).toBeUndefined()
})

test("entries are keyed by the full URL, query included", async () => {
  const cache = createDataCache()
  cache.prefetch("/a?x=1", async () => data(1))
  expect(cache.take("/a?x=2")).toBeUndefined()
  expect(await cache.take("/a?x=1")).toEqual(data(1))
})

test("a failed, redirecting or erroring prefetch is not kept", async () => {
  const cache = createDataCache()
  cache.prefetch("/f", async () => Promise.reject(new Error("offline")))
  cache.prefetch("/r", async () => ({ type: "redirect", to: "/login" }))
  cache.prefetch("/e", async () => ({ type: "error", error: new Error("x") }))
  await Bun.sleep(0)
  expect(cache.take("/f")).toBeUndefined()
  expect(cache.take("/r")).toBeUndefined()
  expect(cache.take("/e")).toBeUndefined()
})

test("clear drops every entry", () => {
  const cache = createDataCache()
  cache.prefetch("/a", async () => data(1))
  cache.clear()
  expect(cache.take("/a")).toBeUndefined()
})

test("the prefetch queue starts the last added first, at most limit at once, and clear drops what has not started", async () => {
  const idle: Array<() => void> = []
  const started: string[] = []
  const finish = new Map<string, () => void>()
  const queue = createPrefetchQueue<string>(
    (href) => new Promise<void>((resolve) => (started.push(href), finish.set(href, resolve))),
    { limit: 2, idle: (fn) => void idle.push(fn) },
  )
  for (const href of ["a", "b", "c", "d", "e"]) queue.add(href)
  expect(started).toEqual([])
  idle.shift()!()
  expect(started).toEqual(["e", "d"])
  finish.get("e")!()
  await Bun.sleep(0)
  idle.shift()!()
  expect(started).toEqual(["e", "d", "c"])
  queue.clear()
  finish.get("d")!()
  finish.get("c")!()
  await Bun.sleep(0)
  expect(idle).toEqual([])
  expect(started).toEqual(["e", "d", "c"])
})

test("remove takes a queued item out before it starts", () => {
  const idle: Array<() => void> = []
  const started: string[] = []
  const queue = createPrefetchQueue<string>(async (href) => void started.push(href), {
    idle: (fn) => void idle.push(fn),
  })
  for (const href of ["a", "b", "c"]) queue.add(href)
  expect(queue.remove("b")).toBe(true)
  expect(queue.remove("x")).toBe(false)
  idle.shift()!()
  expect(started).toEqual(["c", "a"])
  expect(queue.remove("a")).toBe(false)
})

test("held payloads answer a URL once until cleared, keep only data, and drop the least recently used past max", async () => {
  const held = createHeldPayloads({ max: 2 })
  let reads = 0
  const read = async () => data(++reads)
  expect(await held.read("/a", read)).toEqual(data(1))
  expect(await held.read("/a", read)).toEqual(data(1))
  await held.read("/b", read)
  await held.read("/a", read)
  await held.read("/c", read)
  expect([held.has("/a"), held.has("/b"), held.has("/c")]).toEqual([true, false, true])
  held.read("/r", async () => ({ type: "reload" }))
  held.read("/u", async () => ({ type: "data", data: {}, unread: true }))
  held.read("/f", async () => Promise.reject(new Error("offline")))
  await Bun.sleep(0)
  expect([held.has("/r"), held.has("/u"), held.has("/f")]).toEqual([false, false, false])
  held.clear()
  expect(held.has("/a")).toBe(false)
  expect(reads).toBe(3)
})

test("automatic prefetch is off under saveData or a 2g connection", () => {
  expect(canAutoPrefetch(undefined)).toBe(true)
  expect(canAutoPrefetch({ effectiveType: "4g" })).toBe(true)
  expect(canAutoPrefetch({ saveData: true })).toBe(false)
  expect(canAutoPrefetch({ effectiveType: "2g" })).toBe(false)
  expect(canAutoPrefetch({ effectiveType: "slow-2g" })).toBe(false)
})

test("automatic prefetch is off under prefers-reduced-data: reduce", () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "matchMedia")
  const queries: string[] = []
  let reduce = true
  Object.defineProperty(globalThis, "matchMedia", {
    value: (query: string) => (queries.push(query), { matches: reduce }),
    configurable: true,
    writable: true,
  })
  try {
    expect(canAutoPrefetch(undefined)).toBe(false)
    expect(queries).toEqual(["(prefers-reduced-data: reduce)"])
    reduce = false
    expect(canAutoPrefetch({ effectiveType: "4g" })).toBe(true)
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "matchMedia", descriptor)
    else delete (globalThis as { matchMedia?: unknown }).matchMedia
  }
})
