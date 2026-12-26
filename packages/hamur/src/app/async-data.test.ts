import { describe, expect, test } from "bun:test"
import {
  asyncDataKey,
  clearAsyncData,
  createAsyncData,
  FROM_PAGE,
  type AsyncDataOptions,
  type PageValue,
} from "./async-data.ts"
import { functionInputHash } from "../shared/function-hash.ts"
import { setPrerenderedData } from "./data.ts"
import { serverFunctionStub } from "./server-function-call.ts"
import { isHandlerReference } from "./server-function.ts"
import { defineHandler } from "../runtime/function.ts"
import { createError, isHamurError, toHamurError } from "./error.ts"
import { redirect } from "./redirect.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { FetchError } from "../shared/fetch.ts"
import { markNetworkError, setOfflineRetry } from "./online.ts"
import * as offlineRetry from "./offline-retry.ts"
import { parse, stringify } from "../shared/serialize.ts"

const tick = () => new Promise((resolve) => setTimeout(resolve, 1))

describe("createAsyncData shared", () => {
  const once = () => {
    const kept = new Map<string, Promise<unknown>>()
    return <T>(key: string, run: () => T | Promise<T>): Promise<T> => {
      if (!kept.has(key)) kept.set(key, Promise.resolve().then(run))
      return kept.get(key) as Promise<T>
    }
  }

  test("a derived useFetch GET key goes through shared; an explicit key and another method do not", async () => {
    const store = createAsyncData({ ssr: true, shared: once() })
    let calls = 0
    const handler = async () => ++calls
    store.fetch("$fetch:GET:/api/nav", handler)
    store.fetch("$fetch:GET:/api/nav", handler)
    await store.settled()
    expect(calls).toBe(1)
    const another = createAsyncData({ ssr: true, shared: once() })
    for (const key of ["post", "$fetch:POST:/api/nav"]) another.fetch(key, handler)
    await another.settled()
    expect(calls).toBe(3)
  })

  test("two pages with an explicit key run the handler each, two with a derived key once", async () => {
    const shared = once()
    let calls = 0
    const handler = async () => ++calls
    for (const key of ["nav", "nav", "$fetch:GET:/api/nav", "$fetch:GET:/api/nav"]) {
      const page = createAsyncData({ ssr: true, shared })
      page.fetch(key, handler)
      await page.settled()
    }
    expect(calls).toBe(3)
  })
})

describe("createAsyncData", () => {
  test("two components with the same key share one call", async () => {
    const store = createAsyncData({ ssr: true })
    let calls = 0
    const handler = async () => (calls++, "v")
    const a = store.fetch("k", handler)
    const b = store.fetch("k", handler)
    expect(calls).toBe(1)
    expect(a.status).toBe("pending")
    await b.promise
    expect(calls).toBe(1)
    expect(store.get("k")).toMatchObject({ data: "v", status: "success", error: undefined })
  })

  test("a failing handler becomes error state and the promise does not reject", async () => {
    const store = createAsyncData()
    const failure = new Error("nope")
    const entry = store.fetch("k", async () => Promise.reject(failure), { default: () => "fallback" })
    expect(entry.data).toBe("fallback")
    await entry.promise
    expect(store.get("k")).toMatchObject({ status: "error", data: "fallback" })
    expect(store.get("k")!.error).toMatchObject({ status: 500, message: "nope", cause: failure })
  })

  test("on the client a rejected run and a restored { error } both hold a HamurError with status, message, data and cause", async () => {
    const failure = new FetchError("/api/x", "GET", 404, "Not Found", { status: 404, message: "nope", data: { id: 1 } })
    const restored = parse(
      stringify(createError({ status: 404, message: "nope", data: { id: 1 }, fatal: true })),
    ) as Error
    const client = createAsyncData({ initial: { saved: { error: restored } } })
    const saved = client.get("saved")!.error
    expect(isHamurError(saved)).toBe(true)
    expect(saved).toMatchObject({ status: 404, message: "nope", data: { id: 1 }, fatal: true, cause: restored })
    client.hydrating = false
    await client.fetch("run", async () => Promise.reject(failure)).promise
    const ran = client.get("run")!.error
    expect(isHamurError(ran)).toBe(true)
    expect(ran).toMatchObject({ status: 404, message: "nope", data: { id: 1 }, fatal: false, cause: failure })
  })

  test("with mask a failing run stores mask(error), and dump() returns it", async () => {
    const failure = new Error("secret")
    const masked = createError({ status: 500, message: "Internal Server Error" })
    const seen: unknown[] = []
    const store = createAsyncData({ ssr: true, mask: (error) => (seen.push(error), masked) })
    await store.fetch("k", async () => Promise.reject(failure)).promise
    expect(store.get("k")?.error).toBe(masked)
    expect(store.dump()).toEqual({ k: { error: masked } })
    expect(seen).toEqual([failure])
  })

  test("transform and default apply", async () => {
    const store = createAsyncData()
    const entry = store.fetch("k", async () => 2, { transform: (n: number) => n * 10, default: () => 0 })
    expect(entry.data).toBe(0)
    await entry.promise
    expect(store.get("k")?.data).toBe(20)
  })

  test("server: false does not run on the server and runs on the client", async () => {
    const server = createAsyncData({ ssr: true })
    let calls = 0
    const handler = () => void calls++
    expect(server.fetch("k", handler, { server: false }).status).toBe("idle")
    expect(calls).toBe(0)
    expect(server.dump()).toEqual({})
    const client = createAsyncData()
    client.fetch("k", handler, { server: false })
    expect(calls).toBe(1)
  })

  test("settled waits for entries started while waiting", async () => {
    const store = createAsyncData({ ssr: true })
    store.fetch("a", async () => {
      await tick()
      store.fetch("b", async () => {
        await tick()
        return "b"
      })
      return "a"
    })
    await store.settled()
    expect(store.dump()).toEqual({ a: { data: "a" }, b: { data: "b" } })
  })

  test("dump round-trips through the serializer and the client reuses it without calling the handler", async () => {
    const server = createAsyncData({ ssr: true })
    server.fetch("when", async () => new Date(5))
    server.fetch("bad", async () => Promise.reject(new Error("x")))
    server.fetch("later", () => new Promise(() => {}))
    await Promise.race([server.settled(), tick().then(() => undefined)])
    const initial = parse(stringify(server.dump(), "payload.data.$async")) as never
    const client = createAsyncData({ initial })
    let calls = 0
    const handler = () => (calls++, new Date(9))
    expect(client.fetch("when", handler)).toMatchObject({ status: "success", data: new Date(5) })
    expect(client.fetch("bad", handler).status).toBe("error")
    expect(calls).toBe(0)
    await client.refresh("when")
    expect(calls).toBe(1)
    expect(client.get("when")?.data).toEqual(new Date(9))
  })

  test("refresh re-runs, supersedes a run in flight and notifies subscribers", async () => {
    const store = createAsyncData()
    const results = [
      Promise.resolve("slow-old").then(async (v) => (await tick(), await tick(), v)),
      Promise.resolve("new"),
    ]
    let i = 0
    const entry = store.fetch("k", () => results[i++]!)
    let notified = 0
    store.subscribe("k", () => notified++)
    const refreshed = store.refresh("k")
    await Promise.all([entry.promise, refreshed])
    expect(store.get("k")?.data).toBe("new")
    expect(notified).toBeGreaterThanOrEqual(2)
    expect(store.get("k")).not.toBe(entry)
  })

  test("clearAsyncData deletes entries no one subscribes to, one key or all, and ignores runs in flight", async () => {
    const store = createAsyncData()
    const entry = store.fetch("a", async () => (await tick(), "a"))
    store.fetch("b", async () => "b")
    clearAsyncData({ asyncData: store }, "a")
    await entry.promise
    expect(store.has("a")).toBe(false)
    expect(store.has("b")).toBe(true)
    clearAsyncData({ asyncData: store })
    expect(store.has("b")).toBe(false)
  })

  test("hydrating is true only for a store restored from the payload, until it is turned off", () => {
    expect(createAsyncData().hydrating).toBe(false)
    expect(createAsyncData({ ssr: true }).hydrating).toBe(false)
    const client = createAsyncData({ initial: {} })
    expect(client.hydrating).toBe(true)
    client.hydrating = false
    expect(client.hydrating).toBe(false)
  })

  test("while hydrating a server: false entry stays idle and endHydration() starts its deferred run once", async () => {
    const client = createAsyncData({ initial: {} })
    let calls = 0
    const handler = async () => (++calls, 42)
    const heard: string[] = []
    client.subscribe("k", () => heard.push(client.get("k")!.status))
    expect(client.fetch("k", handler, { server: false, default: () => 0, cached: undefined })).toMatchObject({
      status: "idle",
      data: 0,
      promise: undefined,
    })
    expect(client.fetch("k", handler, { server: false, cached: undefined }).status).toBe("idle")
    await tick()
    expect(calls).toBe(0)
    heard.length = 0
    client.endHydration()
    expect(client.hydrating).toBe(false)
    expect(heard).toEqual(["pending"])
    await client.get("k")!.promise
    expect(client.get("k")).toMatchObject({ status: "success", data: 42 })
    expect(calls).toBe(1)
    client.endHydration()
    expect(calls).toBe(1)
  })

  test("endHydration() runs deferred keys in call order and skips a key cleared before it", async () => {
    const client = createAsyncData({ initial: {} })
    const order: string[] = []
    const handler = (name: string) => async () => (order.push(name), name)
    client.fetch("a", handler("a"), { server: false })
    client.fetch("b", handler("b"), { server: false })
    client.fetch("c", handler("c"), { server: false })
    client.clear("b")
    client.endHydration()
    await client.settled()
    expect(order).toEqual(["a", "c"])
    expect(client.has("b")).toBe(false)
  })

  test("hasDeferred() tells whether a server: false entry was left idle for the client", () => {
    const server = createAsyncData({ ssr: true })
    server.fetch("on", async () => 1)
    server.fetch("later", async () => 1, { server: false, immediate: false })
    expect(server.hasDeferred()).toBe(false)
    server.fetch("off", async () => 1, { server: false, cached: undefined })
    expect(server.hasDeferred()).toBe(true)
    expect(server.get("off")?.status).toBe("idle")
    expect(server.dump()).toEqual({})
    const client = createAsyncData({ initial: {} })
    client.fetch("off", async () => 1, { server: false })
    expect(client.hasDeferred()).toBe(true)
    client.endHydration()
    expect(client.hasDeferred()).toBe(false)
  })

  test("a server: false entry runs at once when the store is not hydrating", async () => {
    let calls = 0
    const handler = async () => ++calls
    const mounted = createAsyncData()
    expect(mounted.fetch("k", handler, { server: false }).status).toBe("pending")
    const hydrated = createAsyncData({ initial: {} })
    hydrated.endHydration()
    expect(hydrated.fetch("k", handler, { server: false }).status).toBe("pending")
    expect(calls).toBe(2)
  })

  test("cached: undefined re-runs a settled entry and keeps the old data visible while pending", async () => {
    const store = createAsyncData()
    let calls = 0
    const handler = async () => ++calls
    await store.fetch("k", handler).promise
    expect(store.fetch("k", handler).status).toBe("success")
    const entry = store.fetch("k", handler, { cached: undefined })
    expect(entry).toMatchObject({ status: "pending", data: 1 })
    await entry.promise
    expect(calls).toBe(2)
    expect(store.get("k")).toMatchObject({ status: "success", data: 2 })
    await store.fetch("k", async () => Promise.reject(new Error("x"))).promise
    await store.fetch("k", handler, { cached: undefined }).promise
    expect(store.get("k")?.data).toBe(3)
  })

  test("a cached value is stored as success without running the handler", async () => {
    const store = createAsyncData()
    let calls = 0
    const handler = async () => (++calls, "fresh")
    expect(store.fetch("new", handler, { cached: "kept" })).toMatchObject({
      status: "success",
      data: "kept",
      promise: undefined,
    })
    await store.fetch("old", handler).promise
    expect(store.fetch("old", handler, { cached: "kept" })).toMatchObject({ status: "success", data: "kept" })
    expect(calls).toBe(1)
    await store.refresh("new")
    expect(store.get("new")?.data).toBe("fresh")
  })

  test("two first calls of one key in one render share one run", async () => {
    const store = createAsyncData()
    let calls = 0
    const handler = async () => ++calls
    await store.fetch("k", handler).promise
    const a = store.fetch("k", handler, { cached: undefined })
    const b = store.fetch("k", handler, { cached: undefined })
    expect(b).toBe(a)
    await b.promise
    expect(calls).toBe(2)
  })

  test("on the server cached: undefined never re-runs an entry of the same request", async () => {
    const store = createAsyncData({ ssr: true })
    let calls = 0
    const handler = async () => ++calls
    await store.fetch("k", handler, { cached: undefined }).promise
    expect(store.fetch("k", handler, { cached: undefined }).status).toBe("success")
    expect(store.fetch("off", handler, { server: false, cached: undefined }).status).toBe("idle")
    expect(calls).toBe(1)
  })

  test("while hydrating a restored success is re-run only without a cached value, a restored error is kept", async () => {
    const client = createAsyncData({ initial: { ok: { data: 1 }, bad: { error: "server" } } })
    let calls = 0
    const handler = async () => ++calls
    expect(client.fetch("ok", handler, { cached: 1 })).toMatchObject({ status: "success", data: 1 })
    expect(client.fetch("bad", handler, { cached: undefined })).toMatchObject({
      status: "error",
      error: { status: 500, message: "server" },
    })
    expect(calls).toBe(0)
    client.hydrating = false
    await client.fetch("ok", handler, { cached: undefined }).promise
    await client.fetch("bad", handler, { cached: undefined }).promise
    expect(calls).toBe(2)
    expect(client.get("bad")?.status).toBe("success")
  })

  test("a restored entry keeps the first handler and refresh runs it", async () => {
    const client = createAsyncData({ initial: { k: { data: 1 } } })
    client.fetch("k", async () => 2)
    expect(client.get("k")?.data).toBe(1)
    await client.refresh("k")
    expect(client.get("k")?.data).toBe(2)
  })

  test("refresh with a handler runs that handler, not the first one", async () => {
    const store = createAsyncData()
    await store.fetch("k", async () => "h1").promise
    await store.refresh("k", async () => "h2")
    expect(store.get("k")?.data).toBe("h2")
    await store.refresh("k")
    expect(store.get("k")?.data).toBe("h2")
  })

  test("clear resets a subscribed entry to idle with default(), notifies, and refresh runs the kept handler once", async () => {
    const store = createAsyncData()
    let calls = 0
    await store.fetch("k", async () => `v${++calls}`, { default: () => "none" }).promise
    const seen: unknown[] = []
    store.subscribe("k", () => seen.push(store.get("k")?.status))
    clearAsyncData({ asyncData: store }, "k")
    expect(store.get("k")).toEqual({ data: "none", error: undefined, status: "idle", promise: undefined })
    expect(seen).toEqual(["idle"])
    store.fetch("k", async () => "ignored")
    expect(store.get("k")?.status).toBe("idle")
    await store.refresh("k")
    expect(calls).toBe(2)
    expect(store.get("k")).toMatchObject({ status: "success", data: "v2" })
  })

  test("clear during a pending run leaves idle, drops the late result and aborts the run's signal", async () => {
    const store = createAsyncData()
    let release!: () => void
    let signal: AbortSignal | undefined
    const entry = store.fetch("k", async (ctx) => {
      signal = ctx.signal
      await new Promise<void>((resolve) => (release = resolve))
      return "late"
    })
    store.subscribe("k", () => {})
    store.clear("k")
    expect(signal?.aborted).toBe(true)
    release()
    await entry.promise
    expect(store.get("k")).toMatchObject({ status: "idle", data: undefined })
    store.clear()
    expect(store.has("k")).toBe(true)
  })

  test("a re-run started by fetch notifies its subscribers once in the next microtask, not during the call", async () => {
    const store = createAsyncData()
    const handler = async () => (await tick(), "v")
    await store.fetch("k", handler).promise
    let calls = 0
    store.subscribe("k", () => calls++)
    const entry = store.fetch("k", handler, { cached: undefined })
    expect(entry.status).toBe("pending")
    expect(store.get("k")).toBe(entry)
    expect(calls).toBe(0)
    await Promise.resolve()
    expect(calls).toBe(1)
    await entry.promise
    expect(calls).toBe(2)
  })

  test("the handler's signal aborts when the run is superseded", async () => {
    const store = createAsyncData()
    const signals: AbortSignal[] = []
    const handler = ({ signal }: { signal: AbortSignal }) => (signals.push(signal), new Promise<string>(() => {}))
    store.fetch("k", handler)
    void store.refresh("k")
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false])
  })

  test("dedupe: defer makes a refresh during a pending run return its promise without calling the handler", async () => {
    const store = createAsyncData()
    let calls = 0
    const entry = store.fetch("k", async () => (await tick(), ++calls), { dedupe: "defer" })
    const again = store.refresh("k")
    expect(again).toBe(entry.promise!)
    await again
    expect(calls).toBe(1)
    await store.refresh("k")
    expect(calls).toBe(2)
  })

  test("immediate: false leaves a new entry idle until refresh, on the client and on the server", async () => {
    for (const store of [createAsyncData(), createAsyncData({ ssr: true })]) {
      let calls = 0
      const handler = async () => ++calls
      expect(store.fetch("k", handler, { immediate: false, cached: undefined }).status).toBe("idle")
      expect(store.fetch("k", handler, { immediate: false, cached: undefined }).status).toBe("idle")
      await store.settled()
      expect(store.dump()).toEqual({})
      expect(calls).toBe(0)
      await store.refresh("k")
      expect(calls).toBe(1)
      expect(store.get("k")?.data).toBe(1)
    }
  })

  test("a handler that throws synchronously ends in error on the client and on the server, and settled resolves", async () => {
    for (const store of [createAsyncData(), createAsyncData({ ssr: true })]) {
      const failure = new Error("sync")
      const seen: string[] = []
      store.subscribe("k", () => seen.push(store.get("k")!.status))
      const entry = store.fetch("k", () => {
        throw failure
      })
      expect(entry.status).toBe("error")
      expect(entry.error).toMatchObject({ message: "sync", cause: failure })
      expect(seen).toEqual([])
      const done = await Promise.race([store.settled().then(() => "settled"), tick().then(() => "hung")])
      expect(done).toBe("settled")
      expect(seen).toEqual(["error"])
      expect(store.get("k")?.status).toBe("error")
      await store.refresh("k")
      expect(store.get("k")?.error).toMatchObject({ message: "sync", cause: failure })
    }
  })

  test("an entry is purged a microtask after its last subscriber leaves, and its run is aborted", async () => {
    const store = createAsyncData()
    const unsubscribes = Array.from({ length: 5000 }, (_, i) => {
      const unsubscribe = store.subscribe(`k${i}`, () => {})
      store.fetch(`k${i}`, async () => i)
      return unsubscribe
    })
    await store.settled()
    let signal: AbortSignal | undefined
    const stopPending = store.subscribe("pending", () => {})
    store.fetch("pending", (ctx) => ((signal = ctx.signal), new Promise(() => {})))
    for (const unsubscribe of unsubscribes) unsubscribe()
    stopPending()
    expect(store.has("k0")).toBe(true)
    await Promise.resolve()
    expect(Array.from({ length: 5000 }, (_, i) => store.has(`k${i}`)).some(Boolean)).toBe(false)
    expect(store.has("pending")).toBe(false)
    expect(signal?.aborted).toBe(true)
  })

  test("retain() keeps the keys subscribed now after their subscribers leave, until it is released; a key subscribed again stays", async () => {
    const store = createAsyncData()
    const stopA = store.subscribe("a", () => {})
    const stopB = store.subscribe("b", () => {})
    await store.fetch("a", async () => 1).promise
    await store.fetch("b", async () => 2).promise
    const release = store.retain()
    stopA()
    stopB()
    await tick()
    expect(store.has("a")).toBe(true)
    expect(store.has("b")).toBe(true)
    store.subscribe("b", () => {})
    release()
    release()
    await tick()
    expect(store.has("a")).toBe(false)
    expect(store.has("b")).toBe(true)
  })

  test("a subscriber that comes back in the same tick keeps the entry; an entry never subscribed to is kept", async () => {
    const store = createAsyncData()
    await store.fetch("k", async () => 1).promise
    await store.fetch("never", async () => 1).promise
    store.subscribe("k", () => {})()
    store.subscribe("k", () => {})
    await tick()
    expect(store.has("k")).toBe(true)
    expect(store.has("never")).toBe(true)
  })

  test("nothing is purged while hydrating, and the server store never purges", async () => {
    const client = createAsyncData({ initial: { k: { data: 1 } } })
    client.subscribe("k", () => {})()
    await tick()
    expect(client.has("k")).toBe(true)
    const server = createAsyncData({ ssr: true })
    await server.fetch("k", async () => 1).promise
    server.subscribe("k", () => {})()
    await tick()
    expect(server.has("k")).toBe(true)
  })

  test("restore replaces an entry, aborts its run, notifies its subscribers and hydrates until endHydration", async () => {
    const store = createAsyncData()
    let signal: AbortSignal | undefined
    const entry = store.fetch("k", ({ signal: given }) => ((signal = given), new Promise(() => {})))
    expect(entry.status).toBe("pending")
    let heard = 0
    store.subscribe("k", () => void heard++)
    await tick()
    heard = 0
    expect(store.hydrating).toBe(false)
    store.restore({ k: { data: 42 }, failed: { error: createError({ status: 404, message: "gone" }) } })
    expect(signal!.aborted).toBe(true)
    expect(heard).toBe(1)
    expect(store.get("k")).toEqual({ data: 42, error: undefined, status: "success", promise: undefined })
    expect(store.get("failed")).toMatchObject({ status: "error", error: { status: 404, message: "gone" } })
    expect(store.hydrating).toBe(true)
    let runs = 0
    expect(store.fetch("k", async () => (runs++, 1), { cached: 42 }).data).toBe(42)
    expect(runs).toBe(0)
    store.endHydration()
    expect(store.hydrating).toBe(false)
  })

  test("prime stores the page's entries without hydrating: a first call runs no handler until endHydration, and an entry on screen stays", async () => {
    const store = createAsyncData()
    let runs = 0
    const run = async () => `run ${++runs}`
    await store.fetch("user", run).promise
    store.subscribe("user", () => {})
    store.prime({ user: { data: "file" }, page: { data: "file" }, failed: { error: new Error("x") } })
    expect([store.hydrating, store.get("user")!.data, store.has("failed")]).toEqual([false, "run 1", false])
    expect(store.fetch("page", run, { cached: undefined }).status).toBe("success")
    expect(store.get("page")!.data).toBe("file")
    expect(runs).toBe(1)
    store.endHydration()
    await store.fetch("page", run, { cached: undefined }).promise
    expect(store.get("page")!.data).toBe("run 2")
  })

  test("renewPrimed runs the handler of a primed entry still in use, and leaves one that ran or was set here", async () => {
    const store = createAsyncData()
    const entries = { user: { data: "file" }, edited: { data: "file" }, gone: { data: "file" } }
    store.prime(entries)
    const runs: string[] = []
    for (const key of Object.keys(entries))
      store.fetch(key, async () => (runs.push(key), "live"), { cached: undefined })
    for (const key of ["user", "edited"]) store.subscribe(key, () => {})
    store.endHydration()
    store.setData("edited", "mine")
    expect(runs).toEqual([])
    store.renewPrimed()
    await store.settled()
    expect([runs, store.get("user")!.data, store.get("edited")!.data]).toEqual([["user"], "live", "mine"])
    store.renewPrimed()
    expect(runs).toEqual(["user"])
  })

  test("renewPrimed runs the initial entries of a prerendered page, also after their values were revived", async () => {
    for (const prerendered of [true, false]) {
      const initial = { user: { data: "build" }, revived: { data: "raw" } }
      const store = createAsyncData({ initial, prerendered })
      store.restore({ revived: { data: "build" } })
      const runs: string[] = []
      for (const key of Object.keys(initial)) {
        store.fetch(key, async () => (runs.push(key), "live"), { cached: store.get(key)!.data })
        store.subscribe(key, () => {})
      }
      store.endHydration()
      store.renewPrimed()
      await store.settled()
      expect(runs).toEqual(prerendered ? ["user", "revived"] : [])
    }
  })

  test("a server: false entry first called after restore waits for endHydration", async () => {
    const store = createAsyncData()
    store.restore({})
    let runs = 0
    expect(store.fetch("late", async () => (runs++, 1), { server: false, cached: undefined }).status).toBe("idle")
    await tick()
    expect(runs).toBe(0)
    store.endHydration()
    await store.get("late")!.promise
    expect(runs).toBe(1)
    expect(store.get("late")!.data).toBe(1)
  })

  test("an entry whose last subscriber left during a restore's hydration is purged at endHydration, so the next visit runs its handler again", async () => {
    const store = createAsyncData()
    let runs = 0
    const time = async () => ++runs
    const visit = () => {
      store.fetch("time", time, { server: false, cached: undefined })
      return store.subscribe("time", () => {})
    }
    const leaveA = visit()
    await store.get("time")!.promise
    expect(runs).toBe(1)
    store.restore({})
    leaveA()
    await tick()
    store.endHydration()
    expect(store.has("time")).toBe(false)
    store.restore({})
    const leaveAgain = visit()
    store.endHydration()
    await store.get("time")!.promise
    expect(runs).toBe(2)
    expect(store.get("time")!.data).toBe(2)
    leaveAgain()
  })

  test("an entry that got a subscriber back before endHydration is kept", async () => {
    const store = createAsyncData()
    await store.fetch("k", async () => 1).promise
    const leave = store.subscribe("k", () => {})
    store.restore({})
    leave()
    await tick()
    const stay = store.subscribe("k", () => {})
    store.endHydration()
    await tick()
    expect(store.get("k")!.data).toBe(1)
    stay()
  })
})

describe("setData", () => {
  test("replaces data, notifies, and keeps status and error", async () => {
    const store = createAsyncData()
    const entry = store.fetch("todos", async () => ["a"])
    await entry.promise
    let heard = 0
    store.subscribe("todos", () => heard++)
    store.setData("todos", ["a", "b"])
    expect(store.get("todos")).toMatchObject({ data: ["a", "b"], status: "success", error: undefined })
    expect(heard).toBe(1)
  })

  test("a key with no entry does nothing, and the next run replaces the written data", async () => {
    const store = createAsyncData()
    store.setData("none", 1)
    expect(store.has("none")).toBe(false)
    await store.fetch("k", async () => 1).promise
    store.setData("k", 2)
    await store.refresh("k")
    expect(store.get("k")!.data).toBe(1)
  })
})

describe("pick", () => {
  test("stores and dumps only the picked keys of an object result", async () => {
    const store = createAsyncData({ ssr: true })
    await store.fetch("k", async () => ({ id: 1, secret: "s" }), { pick: ["id"] }).promise
    expect(store.get("k")!.data).toEqual({ id: 1 })
    expect(store.dump()).toEqual({ k: { data: { id: 1 } } })
  })

  test("picks after transform, and stores a string result as is", async () => {
    const store = createAsyncData({ ssr: true })
    await store.fetch("a", async () => ({ id: 1, secret: "s" }), {
      transform: (value) => ({ ...value, extra: true }),
      pick: ["extra"],
    }).promise
    expect(store.get("a")!.data).toEqual({ extra: true })
    await store.fetch("b", async () => "text", { pick: ["id"] }).promise
    expect(store.get("b")!.data).toBe("text")
  })
})

describe("app.offlineRetry", () => {
  test("a run whose $fetch failed with a network error waits for online and resumes; other errors and the server fail at once", async () => {
    setOfflineRetry(offlineRetry)
    try {
      const store = createAsyncData()
      let calls = 0
      const entry = store.fetch("todos", async () => {
        if (++calls === 1) {
          const error = new TypeError("Failed to fetch")
          markNetworkError(error)
          throw error
        }
        return ["a"]
      })
      await Bun.sleep(5)
      expect([calls, store.get("todos")!.status]).toEqual([1, "pending"])
      dispatchEvent(new Event("online"))
      await entry.promise
      expect([calls, store.get("todos")!.status, store.get("todos")!.data]).toEqual([2, "success", ["a"]])
      await store.fetch("plain", async () => Promise.reject(new TypeError("not the network"))).promise
      expect(store.get("plain")!.status).toBe("error")
      const server = createAsyncData({ ssr: true })
      const failure = new TypeError("Failed to fetch")
      markNetworkError(failure)
      await server.fetch("x", async () => Promise.reject(failure)).promise
      expect(server.get("x")!.status).toBe("error")
    } finally {
      setOfflineRetry(undefined)
    }
  })
})

describe("keys from the handler", () => {
  const getPost = serverFunctionStub<{ id: number }, string>("0123456789abcdef", {
    method: "GET",
    url: "/_hamur/fn/0123456789abcdef",
    prerender: true,
  })

  test("asyncDataKey is $fn:<id>:<functionInputHash(input)>, with no input too", () => {
    expect(asyncDataKey(getPost, { id: 1 })).toBe(`$fn:0123456789abcdef:${functionInputHash({ id: 1 })}`)
    expect(asyncDataKey(getPost)).toBe(`$fn:0123456789abcdef:${functionInputHash(undefined)}`)
    expect(asyncDataKey(getPost, { id: 1 })).not.toBe(asyncDataKey(getPost, { id: 2 }))
  })

  test("the key's hash is the name of the static file of the same input", async () => {
    const original = globalThis.fetch
    const urls: string[] = []
    globalThis.fetch = (async (url: string) => {
      urls.push(url)
      return new Response(stringify({ value: "post" }))
    }) as never
    setPrerenderedData(true)
    try {
      await getPost({ id: 1 })
    } finally {
      setPrerenderedData(false)
      globalThis.fetch = original
    }
    expect(urls).toEqual([`/_hamur/fn/0123456789abcdef/${asyncDataKey(getPost, { id: 1 }).split(":")[2]}.json`])
  })

  test("an input the serializer refuses throws its coded error at the call", () => {
    expect(() => asyncDataKey(getPost, new File(["x"], "x.txt") as never)).toThrow(DiagnosticError)
    expect(() => asyncDataKey(getPost, (() => 1) as never)).toThrow("Cannot serialize a function at input")
  })

  test("isHandlerReference tells a stub and a server handler from a getter key, without reading length", () => {
    const zero = Object.assign(() => "key", { id: "x" })
    expect([
      isHandlerReference(getPost),
      isHandlerReference(defineHandler({ handler: () => 1 })),
      isHandlerReference(zero),
      isHandlerReference(async (a: number) => a),
      isHandlerReference("key"),
      isHandlerReference(undefined),
    ]).toEqual([true, true, false, false, false, false])
  })

  test("clearAsyncData takes the handler and its input; a handler alone clears every input", () => {
    const store = createAsyncData()
    const keys = [
      asyncDataKey(getPost, { id: 1 }),
      asyncDataKey(getPost, { id: 2 }),
      "$fn:fedcba9876543210:0000000000000000",
    ]
    for (const key of keys) store.fetch(key, () => 1)
    clearAsyncData({ asyncData: store }, getPost, { id: 1 })
    expect(keys.map((key) => store.has(key))).toEqual([false, true, true])
    clearAsyncData({ asyncData: store }, getPost)
    expect(keys.map((key) => store.has(key))).toEqual([false, false, true])
  })
})

describe("a thrown redirect", () => {
  test("clear() drops the target with the result", async () => {
    const store = createAsyncData()
    store.fetch("k", async () => {
      throw redirect("/login")
    })
    await store.settled()
    store.subscribe("k", () => {})
    store.clear("k")
    expect(store.get("k")).toMatchObject({ status: "idle", redirect: undefined })
    expect(store.redirected()).toBeUndefined()
  })

  test("is no error: the entry holds the target, data stays, and redirected() reads it", async () => {
    const store = createAsyncData()
    let fail = false
    const handler = async () => {
      if (fail) throw redirect("/login", 303)
      return 1
    }
    store.fetch("k", handler)
    await store.settled()
    fail = true
    await store.refresh("k")
    expect(store.get("k")).toMatchObject({
      data: 1,
      error: undefined,
      status: "redirect",
      redirect: { to: "/login", status: 303 },
      promise: undefined,
    })
    expect(store.redirected()).toEqual({ to: "/login", status: 303 })
    expect(store.dump()).toEqual({ k: { redirect: "/login" } })
    fail = false
    await store.refresh("k")
    expect(store.get("k")).toMatchObject({ data: 1, status: "success", redirect: undefined })
    expect(store.redirected()).toBeUndefined()
  })

  test("a 404 keeps its message, a plain Error is masked, and the redirect option's throw is the run's error", async () => {
    const store = createAsyncData({
      mask: (error) =>
        error instanceof Error && !("status" in error)
          ? createError({ status: 500, message: "masked" })
          : toHamurError(error),
      redirect: () => {
        throw createError({ status: 500, message: "refused" })
      },
    })
    store.fetch("a", () => {
      throw createError({ status: 404, message: "gone" })
    })
    store.fetch("b", () => {
      throw new Error("secret")
    })
    store.fetch("c", () => {
      throw redirect("/x")
    })
    await store.settled()
    expect([
      store.get("a")!.error?.message,
      store.get("b")!.error?.message,
      store.get("c")!.error?.message,
      store.get("c")!.status,
    ]).toEqual(["gone", "masked", "refused", "error"])
  })

  test("a restored { redirect } is held through hydration, then runs again", async () => {
    const store = createAsyncData({ initial: { k: { redirect: "/login" } } })
    expect(store.redirected()).toEqual({ to: "/login", status: 302 })
    let runs = 0
    const entry = store.fetch("k", async () => void runs++, { cached: undefined })
    expect([entry.status, runs]).toEqual(["redirect", 0])
    store.endHydration()
    store.fetch("k", async () => void runs++, { cached: undefined })
    await store.settled()
    expect(runs).toBe(1)
  })

  test("dump leaves out a key called only under a never-hydrated component, and keeps one called outside it too", async () => {
    const store = createAsyncData({ ssr: true })
    store.neverHydrated("only", true)
    store.fetch("only", () => 1)
    store.neverHydrated("both", true)
    store.neverHydrated("both", false)
    store.fetch("both", () => 2)
    store.fetch("plain", () => 3)
    await store.settled()
    expect(store.dump()).toEqual({ both: { data: 2 }, plain: { data: 3 } })
  })
})

describe("a value of the page", () => {
  /** A store whose page has `value` for every key; `first` is a component's first call. */
  function paged(value?: PageValue, initial?: Record<string, { data: unknown }>) {
    const store = createAsyncData(initial && { initial })
    const told: unknown[] = []
    const page = {
      value,
      take: () => page.value,
      asks: () => ({
        gave: (data: unknown) => told.push(["gave", data]),
        failed: (error: unknown) => told.push(error),
      }),
    }
    store.page = page
    let calls = 0
    let answer: () => unknown = () => "own"
    const first = (options: AsyncDataOptions<any, any> = {}, key = "k") =>
      store.fetch<any, any>(key, async () => (calls++, answer()), { ...options, cached: FROM_PAGE as never })
    return { store, page, told, first, calls: () => calls, answers: (next: () => unknown) => void (answer = next) }
  }

  test("is the first call's at once, with no run of the handler; without one the handler runs and tells the page", async () => {
    const { store, page, told, first, calls } = paged({ sent: 1, data: "page" })
    expect(first()).toMatchObject({ status: "success", data: "page" })
    expect(calls()).toBe(0)
    page.value = undefined
    expect(first({}, "other").status).toBe("pending")
    await store.settled()
    expect(store.get("other")).toMatchObject({ status: "success", data: "own" })
    expect(calls()).toBe(1)
    expect(told).toEqual([["gave", "own"]])
  })

  test("is taken by a component's first call alone: one without the mark runs its handler", async () => {
    const { store, calls } = paged({ sent: 1, data: "page" })
    let own = 0
    store.fetch("k", async () => ++own)
    await store.settled()
    expect([store.get("k")!.data, own, calls()]).toEqual([1, 1, 0])
  })

  test("goes through transform and pick as an answer of the handler does", async () => {
    const { store, first, calls } = paged({ sent: 1, data: { id: 1, name: "ada", secret: "x" } })
    expect(first({ pick: ["id"] }).data).toEqual({ id: 1 })
    const entry = first(
      { transform: ({ name }: { name: string }) => ({ name, upper: name.toUpperCase() }), pick: ["upper"] },
      "t",
    )
    expect(entry.status).toBe("pending")
    await store.settled()
    expect(store.get("t")).toMatchObject({ status: "success", data: { upper: "ADA" } })
    expect(calls()).toBe(0)
  })

  test("is made with the options of the component that asks last, with no run", async () => {
    const { store, first, answers, calls } = paged({ sent: 1, data: { id: 1, name: "ada" } })
    expect(first({ pick: ["id"] }).data).toEqual({ id: 1 })
    expect(first().data).toEqual({ id: 1, name: "ada" })
    expect(first({ pick: ["name"] }).data).toEqual({ name: "ada" })
    first({ transform: async ({ name }: { name: string }) => name.toUpperCase() })
    await store.settled()
    expect([store.get("k")!.data, calls()]).toEqual(["ADA", 0])
    answers(() => ({ id: 2, name: "eve" }))
    await store.refresh("k")
    expect(first({ pick: ["id"] }).data).toEqual({ id: 2 })
    expect(calls()).toBe(1)
  })

  test("is made with the options of a component that asks after the one whose picked data the document has", () => {
    const { store, first, calls } = paged({ sent: 1, data: { id: 1, name: "ada" } }, { k: { data: { id: 1 } } })
    store.fetch("k", async () => "own", { pick: ["id"], cached: store.get("k")!.data })
    store.endHydration()
    expect(first().data).toEqual({ id: 1, name: "ada" })
    expect(calls()).toBe(0)
  })

  test("does not come back over data the app set: the handler runs", async () => {
    const { store, first, calls } = paged({ sent: 1, data: "page" })
    first()
    store.setData("k", "set")
    expect(first().data).toBe("set")
    await store.settled()
    expect([store.get("k")!.data, calls()]).toEqual(["own", 1])
  })

  test("offered leaves data the app set after it was asked for, and replaces data the app took back", async () => {
    const { store, first } = paged()
    first()
    await store.settled()
    await tick()
    const asked = performance.now()
    await tick()
    const before = store.get("k")!.data
    store.setData("k", "set")
    store.offer("k", { sent: asked, data: before })
    store.offer("k", { sent: asked, data: "new" })
    expect(store.get("k")!.data).toBe("set")
    store.setData("k", "set again")
    store.setData("k", before)
    store.offer("k", { sent: asked, data: "new" })
    expect(store.get("k")!.data).toBe("new")
    store.setData("k", "set")
    await tick()
    store.offer("k", { sent: performance.now(), data: "new" })
    expect(store.get("k")!.data).toBe("new")
  })

  test("offered leaves an entry the app cleared", async () => {
    const { store, first } = paged({ sent: 1, data: "page" })
    first()
    store.subscribe("k", () => {})
    store.clear("k")
    store.offer("k", { sent: performance.now() + 1_000, data: "new" })
    expect(store.get("k")).toMatchObject({ status: "idle", data: undefined })
  })

  test("on its way is waited for; one that is none in the end has the handler run", async () => {
    const { store, page, first, calls } = paged()
    const way = Promise.withResolvers<{ sent: number; data: unknown }>()
    page.value = { sent: 1, join: () => way.promise }
    expect(first().status).toBe("pending")
    way.resolve({ sent: 1, data: "late" })
    await store.settled()
    expect([store.get("k")!.data, calls()]).toEqual(["late", 0])
    page.value = { sent: 1, join: () => Promise.reject(new Error("left")) }
    first({}, "gone")
    await store.settled()
    expect([store.get("gone")!.data, calls()]).toEqual(["own", 1])
  })

  test("a component that leaves lets go of the value it waits for", async () => {
    const { store, page, first } = paged()
    let signal: AbortSignal | undefined
    page.value = { sent: 1, join: (given) => ((signal = given), new Promise(() => {})) }
    const { promise } = first()
    store.clear("k")
    await promise
    expect(signal!.aborted).toBe(true)
    expect(store.has("k")).toBe(false)
  })

  test("offered replaces what the entry has, with its transform, and never something newer or an entry that asked for nothing", async () => {
    const { store, first, answers } = paged()
    const heard: unknown[] = []
    first({ transform: (value: string) => value.toUpperCase() })
    store.subscribe("k", () => heard.push(store.get("k")!.data))
    await store.settled()
    heard.length = 0
    const later = performance.now() + 1_000
    store.offer("k", { sent: later, data: "new" })
    await store.settled()
    expect(store.get("k")!.data).toBe("NEW")
    store.offer("k", { sent: later - 5_000, data: "old" })
    await store.settled()
    expect(store.get("k")!.data).toBe("NEW")
    first({ immediate: false }, "idle")
    store.offer("idle", { sent: later, data: "new" })
    store.offer("none", { sent: later, data: "new" })
    expect([store.get("idle")!.status, store.has("none")]).toEqual(["idle", false])
    answers(() => "own again")
    await store.refresh("k")
    expect(store.get("k")!.data).toBe("OWN AGAIN")
  })

  test("offered leaves the entry of a component with a getCachedData of its own", () => {
    const { store, first } = paged({ sent: 1, data: "page" })
    first()
    store.cachedByApp.add("k")
    store.offer("k", { sent: performance.now() + 1_000, data: "new" })
    expect([store.get("k")!.data, store.follows("k")]).toEqual(["page", false])
  })

  test("offered again ends the error of a run that failed since", async () => {
    const { store, first, answers } = paged({ sent: 1, data: "page" })
    first()
    answers(() => Promise.reject(createError({ status: 503 })))
    await store.refresh("k")
    expect(store.get("k")!.status).toBe("error")
    store.offer("k", { sent: performance.now() + 1_000, data: "page" })
    expect(store.get("k")).toMatchObject({ status: "success", data: "page", error: undefined })
  })

  test("offered ends a run of the handler that was sent before it", async () => {
    const { store, first, answers } = paged()
    const slow = Promise.withResolvers<string>()
    answers(() => slow.promise)
    first()
    store.offer("k", { sent: performance.now() + 1_000, data: "page" })
    slow.resolve("before")
    await tick()
    expect(store.get("k")).toMatchObject({ status: "success", data: "page" })
  })

  test("a run that fails tells the page why", async () => {
    const { store, told, first, answers } = paged()
    const failure = createError({ status: 403 })
    answers(() => Promise.reject(failure))
    first()
    await store.settled()
    expect(store.get("k")!.status).toBe("error")
    expect(told).toEqual([failure])
  })

  test("a server: false entry takes it when hydration ends", async () => {
    const { store, first, calls } = paged({ sent: 1, data: "page" })
    store.hydrating = true
    expect(first({ server: false }).status).toBe("idle")
    store.endHydration()
    await store.settled()
    expect([store.get("k")!.data, calls()]).toEqual(["page", 0])
  })
})
