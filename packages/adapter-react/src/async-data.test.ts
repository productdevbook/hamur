import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { type AppContext } from "hamur/app"
import {
  createAppContext,
  createAsyncData,
  createHead,
  createState,
  defaultGetCachedData,
  refreshCached,
} from "hamur/adapter"
import { useFetch } from "./index.ts"

const appWith = (initial?: Record<string, { data?: unknown; error?: unknown }>): AppContext =>
  createAppContext({
    state: createState(),
    asyncData: createAsyncData({ initial }),
    config: { public: {} },
    head: createHead(),
  })

describe("getCachedData", () => {
  test("the default returns restored data only while hydrating", () => {
    const app = appWith({ ok: { data: 1 }, bad: { error: "x" } })
    expect(defaultGetCachedData("ok", app)).toBe(1)
    expect(defaultGetCachedData("bad", app)).toBeUndefined()
    expect(defaultGetCachedData("missing", app)).toBeUndefined()
    app.asyncData.hydrating = false
    expect(defaultGetCachedData("ok", app)).toBeUndefined()
  })

  test("the default returns nothing while preview mode is enabled, so the data runs again", () => {
    const app = appWith({ ok: { data: 1 } })
    app.state.set("hamur:preview", { enabled: true, draft: false, state: {} })
    expect(defaultGetCachedData("ok", app)).toBeUndefined()
  })

  test("the default works for an app context without state", () => {
    const app = { asyncData: createAsyncData({ initial: { ok: { data: 1 } } }) } as unknown as AppContext
    expect(defaultGetCachedData("ok", app)).toBe(1)
  })

  test("the default lets a component's first call alone take what a read of the page has", async () => {
    const app = appWith({ ok: { data: 1 } })
    const taken: string[] = []
    app.asyncData.page = { take: (key) => (taken.push(key), { sent: 1, data: "page" }), asks: () => undefined }
    expect(defaultGetCachedData("ok", app, { cause: "initial" })).toBe(1)
    app.asyncData.hydrating = false
    let calls = 0
    const handler = async () => ++calls
    const cached = defaultGetCachedData<unknown>("k", app, { cause: "initial" })
    expect(app.asyncData.fetch<unknown>("k", handler, { cached })).toMatchObject({ status: "success", data: "page" })
    await refreshCached(app, "k", handler, {}, defaultGetCachedData, "refresh:manual")
    expect([app.asyncData.get("k")!.data, calls]).toEqual([1, 1])
    expect(taken).toEqual(["k"])
  })

  test("refresh and watch pass their cause and run the handler only when nothing is cached", async () => {
    const app = appWith()
    let calls = 0
    const handler = async () => ++calls
    await app.asyncData.fetch("k", handler).promise
    const causes: string[] = []
    await refreshCached(
      app,
      "k",
      handler,
      {},
      (_key, _app, { cause }) => (causes.push(cause), undefined),
      "refresh:manual",
    )
    expect(app.asyncData.get("k")?.data).toBe(2)
    await refreshCached(app, "k", handler, {}, (_key, _app, { cause }) => (causes.push(cause), 7), "watch")
    expect(app.asyncData.get("k")).toMatchObject({ status: "success", data: 7 })
    expect(calls).toBe(2)
    expect(causes).toEqual(["refresh:manual", "watch"])
  })
})

describe("useAsyncData in the browser", () => {
  test("watch, refresh and execute run the latest handler; clear, abort, immediate and a shared key behave", async () => {
    const run = Bun.spawn(["bun", join(import.meta.dir, "test/async-client.ts")], { stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    const result = JSON.parse(out)
    expect(result.afterWatch).toEqual([1, 2])
    expect(result.afterRefresh).toEqual([1, 2, 3, 3])
    expect(result.cleared).toEqual({ status: "idle", requests: 4 })
    expect(result.afterClear).toEqual({ status: "success", page: 3, requests: 1 })
    expect(result.aborted).toEqual(["/slow/a true", "/slow/b false"])
    expect(result.idle).toEqual({ status: "idle", requests: 0 })
    expect(result.executed).toEqual({ status: "success", requests: 1 })
    expect(result.shared.requests).toBe(2)
    expect(result.hasPosts).toBe(false)
    expect(result.causes).toEqual({
      k: ["initial", "refresh:manual", "refresh:manual", "watch", "refresh:hook", "refresh:hook"],
      j: ["initial", "refresh:hook"],
    })
    expect(result.handlerFirst).toEqual([1, 2])
    expect(result.handlerKeys).toHaveLength(2)
    expect(result.handlerRefreshed).toEqual([1, 1, 2, 2])
    expect(result.handlerKeyed.calls).toBe(5)
    expect(result.handlerKeyed.keys).toEqual(result.handlerKeyed.expected)
    expect(result.errors).toEqual([])
  })

  test("useFetch takes immediate and dedupe", () => {
    const typed = () => useFetch("/x", { immediate: false, dedupe: "defer" })
    // @ts-expect-error dedupe is "cancel" or "defer"
    const wrong = () => useFetch("/x", { dedupe: "later" })
    expect([typed, wrong].every((fn) => typeof fn === "function")).toBe(true)
  })
})
