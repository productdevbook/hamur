import { afterEach, describe, expect, jest, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { CROSS_REQUEST, fakeWorkerd } from "../../../../tests/utils/workerd-requests.ts"
import { rawRoutes, rootPlugins } from "../../../../tests/utils/route.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { sharedRequestContext, withEvent, type RequestStore } from "./context.ts"
import { createEvent } from "./event.ts"
import { eventHandler } from "./handler.ts"
import { flightOwner, inFlight, keyedLock, LOCK_LEASE, once, setRequestScopedFlights } from "./in-flight.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { overlayDriver } from "./storage/drivers/overlay.ts"
import { createStorage, type StorageDriver } from "./storage/index.ts"
import { linkRequest } from "./telemetry/request-id.ts"

const context = () => sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!
const request = <R>(fn: () => R): R => context().run({ event: createEvent(new Request("http://localhost/")) }, fn)

afterEach(() => setRequestScopedFlights(false))

/** Counts the starts of a key's work, which settles once `release` is called. */
function work() {
  let starts = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  return { start: async () => (++starts, await gate, starts), starts: () => starts, release }
}

describe("inFlight", () => {
  test("on Bun and Node every caller joins the running work of a key, inside a request or outside one", async () => {
    const join = inFlight<number>()
    const { start, starts, release } = work()
    const all = Promise.all([join("k", start), request(() => join("k", start)), request(() => join("k", start))])
    release()
    expect(await all).toEqual([1, 1, 1])
    expect(starts()).toBe(1)
  })

  test("on Workers only calls of one request join, and outside a request nothing is shared", async () => {
    setRequestScopedFlights(true)
    const join = inFlight<number>()
    const { start, starts, release } = work()
    const all = Promise.all([
      request(() => Promise.all([join("k", start), join("k", start)])),
      request(() => join("k", start)),
      join("k", start),
      join("k", start),
    ])
    release()
    await all
    expect(starts()).toBe(4)
  })

  test("on Workers a cache fork and an in-process call belong to the request they were made for", () => {
    setRequestScopedFlights(true)
    const outer = createEvent(new Request("http://localhost/page"))
    const fork = createEvent(new Request("http://localhost/page"))
    const inner = createEvent(new Request("http://localhost/api"))
    linkRequest(fork.request, outer)
    linkRequest(inner.request, fork)
    context().run({ event: outer }, () => {
      expect(withEvent(inner, flightOwner)).toBe(outer)
      expect(flightOwner()).toBe(outer)
    })
    const task = { task: "sync" } as RequestStore
    expect(context().run(task, flightOwner)).toBe(task)
    expect(flightOwner()).toBeUndefined()
  })
})

const flush = async () => {
  for (let i = 0; i < 50; i++) await Promise.resolve()
}
const settled = <T>(promise: Promise<T>) => Promise.race([promise, Bun.sleep(50).then(() => "never settled")])

describe("keyedLock and once on Workers", () => {
  let fake: ReturnType<typeof fakeWorkerd>
  afterEach(() => {
    jest.useRealTimers()
    fake?.close()
  })

  /** A driver whose every call is I/O of the request running now, so two requests' calls interleave. */
  const slow = (inner: StorageDriver): StorageDriver => {
    const io = () => fake.io(undefined, 1)
    return {
      getItem: async (key) => (await io(), inner.getItem(key)),
      setItem: async (key, value, expires) => (await io(), inner.setItem(key, value, expires)),
      hasItem: async (key) => (await io(), inner.hasItem(key)),
      removeItem: async (key) => (await io(), inner.removeItem(key)),
      getKeys: async (prefix) => (await io(), inner.getKeys(prefix)),
      clear: async (prefix) => (await io(), inner.clear(prefix)),
    }
  }

  test("a waiter is woken in its own request; a holder whose request ended fails no one else", async () => {
    fake = fakeWorkerd()
    const lock = keyedLock()
    const order: string[] = []
    const a = fake.request()
    const first = a
      .run(() => lock("k", async () => (order.push("a"), await fake.io("a", 60_000))))
      .catch((error: Error) => error.message)
    await Bun.sleep(1)
    const second = fake.request().run(() => lock("k", async () => (order.push("b"), await fake.io("b", 1))))
    await Bun.sleep(1)
    a.end()
    expect(await first).toBe(CROSS_REQUEST)
    expect(await settled(second)).toBe("b")
    expect(order).toEqual(["a", "b"])
  })

  test("a holder whose request ended keeps the lock LOCK_LEASE ms, then the next waiter takes it; on Bun and Node it is never taken", async () => {
    jest.useFakeTimers()
    fake = fakeWorkerd()
    for (const workers of [true, false]) {
      setRequestScopedFlights(workers)
      const lock = keyedLock()
      const a = fake.request()
      void a.run(() => lock("k", () => fake.io(undefined, 10)))
      a.end({ drop: true })
      let ran = false
      void fake.request().run(() => lock("k", async () => void (ran = true)))
      jest.advanceTimersByTime(LOCK_LEASE - 1)
      await flush()
      expect(ran).toBe(false)
      jest.advanceTimersByTime(1)
      await flush()
      expect(ran).toBe(workers)
    }
  })

  test("two requests' set and remove of one overlay key never interleave, so the lower layer's value stays hidden", async () => {
    fake = fakeWorkerd()
    const encoder = new TextEncoder()
    const low = memoryDriver()
    await low.setItem("k", encoder.encode("old"))
    const overlay = overlayDriver(
      { layers: [{ driver: "top" }, { driver: "low" }] },
      { top: () => slow(memoryDriver()), low: () => low },
    )
    await Promise.all([
      fake.request().run(() => overlay.setItem("k", encoder.encode("new"))),
      fake.request().run(() => overlay.removeItem("k")),
    ])
    expect(await overlay.getItem("k")).toBeUndefined()
  })

  test("increments of two requests, and of calls outside any request, add up on a driver without its own increment", async () => {
    fake = fakeWorkerd()
    const kv = createStorage(slow(memoryDriver()))
    await Promise.all([fake.request().run(() => kv.increment("n")), fake.request().run(() => kv.increment("n"))])
    expect(await kv.getItem("n")).toBe(2)
    await Promise.all([kv.increment("n"), kv.increment("n"), kv.increment("n")])
    expect(await kv.getItem("n")).toBe(5)
  })

  test("once runs a start again when the request that ran it failed, and shares a finished one", async () => {
    fake = fakeWorkerd()
    let starts = 0
    const start = once(async () => {
      if (++starts === 1) throw new Error("down")
      return fake.io(starts, 1)
    })
    await expect(fake.request().run(start)).rejects.toThrow("down")
    expect(await Promise.all([fake.request().run(start), fake.request().run(start)])).toEqual([2, 2])
    expect(starts).toBe(2)
  })

  test("a server plugin start whose first request ended is run again for the next request, which then answers", async () => {
    jest.useFakeTimers()
    fake = fakeWorkerd()
    let starts = 0
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "<p>page</p>" }) },
      rootId: "r",
      asyncContext: () => new AsyncLocalStorage<RequestStore>(),
      serverRoot: rootPlugins([
        { load: async () => ({ default: async () => void (starts++, await fake.io(undefined, 10)) }) },
      ]),
      serverRoutes: rawRoutes([
        { name: "hi", path: "/api/hi", handler: async () => ({ default: eventHandler(() => "hi") }) },
      ]),
    })
    const a = fake.request("/api/hi")
    void a.run(() => handler.fetch(new Request("http://localhost/api/hi")))
    await flush()
    expect(starts).toBe(1)
    a.end({ drop: true })
    const answer = fake.request("/api/hi").run(() => handler.fetch(new Request("http://localhost/api/hi")))
    jest.advanceTimersByTime(LOCK_LEASE)
    await flush()
    expect(starts).toBe(2)
    jest.advanceTimersByTime(10)
    jest.useRealTimers()
    expect(((await settled(answer)) as Response).status).toBe(200)
  })
})
