import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { setClientApp } from "./client-app.ts"
import type { AppContext } from "./app.ts"
import { RELOAD_KEY } from "./chunk.ts"
import { reloadApp, restoreReloadState, RELOAD_STATE_KEY, setRestoreState } from "./reload.ts"
import { serverFunctionStub } from "./server-function-call.ts"
import { serverViewOf } from "./server-component.ts"
import { createState } from "./state.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

let store: Map<string, string>
let loads: string[]
let href: string
const KEYS = ["sessionStorage", "location", "history"] as const
const saved = new Map<string, PropertyDescriptor | undefined>()

const define = (key: string, value: unknown) =>
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
const appOf = (state: Record<string, unknown>, baseURL = "/"): AppContext =>
  ({
    state: createState(state),
    config: { public: {}, runtimeApp: { baseURL, buildAssetsDir: "/_hamur/" } },
  }) as unknown as AppContext
const stamp = () => JSON.parse(store.get(RELOAD_KEY)!)

beforeEach(() => {
  store = new Map()
  loads = []
  href = "http://localhost/cart#top"
  for (const key of KEYS) saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
  define("sessionStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  })
  define("history", { replaceState: (_state: unknown, _title: string, url: string) => (href = url) })
  define("location", {
    get href() {
      return href
    },
    reload: () => loads.push("reload"),
    assign: (to: string) => loads.push(`assign ${to}`),
  })
})

afterEach(() => {
  setClientApp(undefined)
  setRestoreState(false)
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete (globalThis as Record<string, unknown>)[key]
  }
})

test("two calls within the ttl reload once, force reloads again, and the stamp is { url, at } under hamur:reload", () => {
  expect(reloadApp()).toBe(true)
  expect(Object.keys(stamp()).sort()).toEqual(["at", "url"])
  expect(stamp().url).toBe("http://localhost/cart")
  expect(reloadApp()).toBe(false)
  expect(reloadApp({ ttl: 0 })).toBe(true)
  expect(reloadApp({ force: true })).toBe(true)
  expect(loads).toEqual(["reload", "reload", "reload"])
})

test("a path gets the base, another URL is assigned, the current one reloads", () => {
  setClientApp(appOf({}, "/app/"))
  expect(reloadApp({ path: "/other" })).toBe(true)
  expect(reloadApp({ path: "http://localhost/cart" })).toBe(true)
  expect(loads).toEqual(["assign http://localhost/app/other", "reload"])
  expect(stamp().url).toBe("http://localhost/cart")
})

test("a stamp that cannot be written reloads only with force", () => {
  define("sessionStorage", {
    getItem: () => null,
    setItem: () => {
      throw new DOMException("quota", "QuotaExceededError")
    },
  })
  expect(reloadApp()).toBe(false)
  expect(reloadApp({ force: true })).toBe(true)
  expect(loads).toEqual(["reload"])
})

test("hamur:state is written only with persistState, which defaults to app.restoreState", () => {
  setClientApp(appOf({ cart: ["milk"], when: new Date(5) }))
  reloadApp()
  expect(store.has(RELOAD_STATE_KEY)).toBe(false)
  reloadApp({ persistState: true, force: true })
  expect(store.has(RELOAD_STATE_KEY)).toBe(true)
  store.delete(RELOAD_STATE_KEY)
  setRestoreState(true)
  reloadApp({ force: true })
  expect(store.has(RELOAD_STATE_KEY)).toBe(true)
  store.delete(RELOAD_STATE_KEY)
  reloadApp({ persistState: false, force: true })
  expect(store.has(RELOAD_STATE_KEY)).toBe(false)
})

test("restoreReloadState merges the state of its URL before expires, keeps non-JSON values, and removes the item", () => {
  setClientApp(appOf({ cart: ["milk"], when: new Date(5) }))
  reloadApp({ persistState: true })
  const next = appOf({ cart: [] })
  const seen: unknown[] = []
  next.state.subscribe("cart", (value) => void seen.push(value))
  restoreReloadState(next)
  expect(next.state.get("cart")).toEqual(["milk"])
  expect(next.state.get("when")).toEqual(new Date(5))
  expect(seen).toEqual([["milk"]])
  expect(store.has(RELOAD_STATE_KEY)).toBe(false)
})

test("restoreReloadState ignores another URL and an expired item, and removes both", () => {
  setClientApp(appOf({ cart: "milk" }))
  reloadApp({ persistState: true })
  href = "http://localhost/other"
  const other = appOf({ cart: "none" })
  restoreReloadState(other)
  expect(other.state.get("cart")).toBe("none")
  expect(store.has(RELOAD_STATE_KEY)).toBe(false)

  href = "http://localhost/cart"
  reloadApp({ persistState: true, force: true, ttl: 100 })
  const late = appOf({ cart: "none" })
  restoreReloadState(late, Date.now() + 1_000)
  expect(late.state.get("cart")).toBe("none")
  expect(store.has(RELOAD_STATE_KEY)).toBe(false)
})

test("restoreReloadState reads no key and survives a corrupt item", () => {
  store.set(RELOAD_STATE_KEY, "{not json")
  const app = appOf({ cart: "none" })
  restoreReloadState(app)
  expect(app.state.get("cart")).toBe("none")
  expect(store.has(RELOAD_STATE_KEY)).toBe(false)
})

test("a state the serializer refuses is logged and the reload goes on without the item", () => {
  setClientApp(appOf({ fn: () => 1 }))
  const errors: unknown[] = []
  const logged = console.error
  console.error = (...args: unknown[]) => void errors.push(args)
  try {
    expect(reloadApp({ persistState: true })).toBe(true)
  } finally {
    console.error = logged
  }
  expect(store.has(RELOAD_STATE_KEY)).toBe(false)
  expect(loads).toEqual(["reload"])
})

test("on the server reloadApp throws", () => {
  delete (globalThis as Record<string, unknown>).location
  expect(() => reloadApp()).toThrow(diagnostic("HAMUR_E3054", "reloadApp() runs in the browser only"))
})

const skew = (headers: Record<string, string> = { "x-hamur-build": "00000000000000bb" }, body = '{"reload":true}') =>
  new Response(body, { status: 409, headers: { "content-type": "application/json", ...headers } })
const settledWithin = (promise: Promise<unknown>) =>
  Promise.race([
    promise.then(
      () => "resolved",
      () => "rejected",
    ),
    new Promise((resolve) => setTimeout(() => resolve("pending"), 20)),
  ])

test("three islands answered with Hamur's 409 reload the page once through reloadApp and all stay pending", async () => {
  const app = {} as AppContext
  const calls = [serverViewOf(app, skew()), serverViewOf(app, skew()), serverViewOf(app, skew())]
  expect(await Promise.all(calls.map(settledWithin))).toEqual(["pending", "pending", "pending"])
  expect(loads).toEqual(["reload"])
  expect(stamp().url).toBe("http://localhost/cart")
})

test("when the reload stamp refuses the first reload, the 409 rejects with HamurError 409", async () => {
  expect(reloadApp()).toBe(true)
  const refused = await serverViewOf({} as AppContext, skew()).catch(
    (error: { status?: number; message?: string }) => error,
  )
  expect(refused).toMatchObject({ status: 409, message: "The app was updated; reload the page" })
  expect(loads).toEqual(["reload"])
})

test("a 409 without x-hamur-build or without the reload body is an ordinary failed answer", async () => {
  const app = {} as AppContext
  for (const response of [skew({}), skew(undefined, '{"message":"Taken"}'), skew(undefined, "conflict")]) {
    expect(await serverViewOf(app, response).catch((error: { status?: number }) => error.status)).toBe(409)
  }
  expect(loads).toEqual([])
  expect(store.has(RELOAD_KEY)).toBe(false)
})

describe("a server function answered with Hamur's 409", () => {
  const original = globalThis.fetch
  const stub = serverFunctionStub<string, string>("0123456789abcdef", {
    method: "POST",
    url: "/_hamur/fn/0123456789abcdef",
  })
  const answering = (response: () => Response) => {
    globalThis.fetch = (async () => response()) as unknown as typeof fetch
  }
  const reloadAnswer = () => skew({ "x-hamur-build": "00000000000000bb", "x-hamur-fn": "reload" })
  afterEach(() => {
    globalThis.fetch = original
  })

  test("the call reloads the page once through reloadApp and stays pending, however many calls got the 409", async () => {
    answering(reloadAnswer)
    expect(await Promise.all([stub("a"), stub("b")].map(settledWithin))).toEqual(["pending", "pending"])
    expect(loads).toEqual(["reload"])
    expect(stamp().url).toBe("http://localhost/cart")
  })

  test("when the reload stamp refuses, the call rejects with HamurError 409 The app was updated; reload the page", async () => {
    expect(reloadApp()).toBe(true)
    answering(reloadAnswer)
    const refused = await stub("a").catch((error: { status?: number; message?: string }) => error)
    expect(refused).toMatchObject({ status: 409, message: "The app was updated; reload the page" })
    expect(loads).toEqual(["reload"])
  })

  test("a 404 of the call and a 409 that is not Hamur's still throw as before and do not reload", async () => {
    answering(
      () => new Response('{"message":"Not Found"}', { status: 404, headers: { "content-type": "application/json" } }),
    )
    expect(await stub("a").catch((error: { status?: number }) => error.status)).toBe(404)
    for (const response of [
      () => skew({ "x-hamur-fn": "reload" }),
      () => skew({ "x-hamur-build": "00000000000000bb", "x-hamur-fn": "reload" }, '{"message":"Taken"}'),
      () => skew({ "x-hamur-build": "00000000000000bb" }),
    ]) {
      answering(response)
      expect(await stub("a").catch((error: { status?: number }) => error.status)).toBe(409)
    }
    expect(loads).toEqual([])
    expect(store.has(RELOAD_KEY)).toBe(false)
  })

  test("an abort rejects the pending call with the signal's reason, and the page still reloads once", async () => {
    answering(reloadAnswer)
    const controller = new AbortController()
    const call = stub("a", { signal: controller.signal }).catch((error: unknown) => error)
    await new Promise((resolve) => setTimeout(resolve, 5))
    const reason = new Error("stop")
    controller.abort(reason)
    expect(await call).toBe(reason)
    expect(loads).toEqual(["reload"])
  })

  test("a non-Hamur answer with x-hamur-fn: reload keeps its JSON message", async () => {
    answering(() => skew({ "x-hamur-fn": "reload" }, '{"message":"Taken"}'))
    expect(await stub("a").catch((error: { status?: number; message?: string }) => error)).toMatchObject({
      status: 409,
      message: "Taken",
    })
  })

  describe("batch: true", () => {
    const batched = serverFunctionStub<string, string>("fedcba9876543210", {
      method: "POST",
      url: "/_hamur/fn/fedcba9876543210",
      batch: true,
    })

    test("two calls of one batch reload the page once and stay pending", async () => {
      answering(reloadAnswer)
      expect(await Promise.all([batched("a"), batched("b")].map(settledWithin))).toEqual(["pending", "pending"])
      expect(loads).toEqual(["reload"])
    })

    test("when the stamp refuses, every call of the batch rejects with the 409", async () => {
      expect(reloadApp()).toBe(true)
      answering(reloadAnswer)
      const refused = await Promise.all(
        [batched("a"), batched("b")].map((call) => call.catch((error: { status?: number; message?: string }) => error)),
      )
      expect(refused).toEqual([
        expect.objectContaining({ status: 409, message: "The app was updated; reload the page" }),
        expect.objectContaining({ status: 409, message: "The app was updated; reload the page" }),
      ])
    })
  })
})

test("a reload updates or clears the current fragment first", () => {
  reloadApp({ path: "/cart#billing" })
  expect(href).toBe("http://localhost/cart#billing")
  reloadApp({ path: "/cart", force: true })
  expect(href).toBe("http://localhost/cart")
  expect(loads).toEqual(["reload", "reload"])
})
