import { expect, test } from "bun:test"
import { createAppContext } from "../app/app.ts"
import { createHead } from "../app/head.ts"
import { createState } from "../app/state.ts"
import { fetchKey, isPending, mergeCallOptions, resolveCallOptions } from "./index.ts"

test("call options win over the defaults, headers merge by name and query by key", () => {
  const merged = mergeCallOptions<object, object>(
    { baseURL: "/api", headers: { "X-K": "1", "x-b": "b" }, query: { a: 1, b: 2 }, retry: 1 },
    { baseURL: "/v2", headers: new Headers({ "x-k": "2" }), query: { b: 3 }, retry: undefined },
  )
  const { query, ...rest } = merged as { query: () => unknown }
  expect(rest).toEqual({ baseURL: "/v2", headers: { "x-k": "2", "x-b": "b" }, retry: 1 })
  expect(query()).toEqual({ a: 1, b: 3 })
})

test("defaults are copied for every call: a call that mutates its options never changes the next call", () => {
  const defaults = { headers: { "x-k": "1" }, query: { tags: ["a"] }, body: { nested: { n: 1 } } }
  const first = mergeCallOptions(defaults, {})
  first.headers["x-k"] = "changed"
  first.query.tags.push("b")
  first.body.nested.n = 2
  const second = mergeCallOptions(defaults, {})
  expect(second).toEqual({ headers: { "x-k": "1" }, query: { tags: ["a"] }, body: { nested: { n: 1 } } })
  expect(second.headers).not.toBe(defaults.headers)
  expect(second.query.tags).not.toBe(defaults.query.tags)
  expect(defaults).toEqual({ headers: { "x-k": "1" }, query: { tags: ["a"] }, body: { nested: { n: 1 } } })
})

test("a query that is a getter on either side merges when it is read", () => {
  const merged = mergeCallOptions<object, object>({ query: { a: 1 } }, { query: () => ({ b: 2 }) }) as {
    query: () => unknown
  }
  expect(merged.query()).toEqual({ a: 1, b: 2 })
})

test("a function default gets the call's options, the values as they are, and returns the options itself", () => {
  const own = { headers: { "x-own": "1" } }
  const used = resolveCallOptions<{ headers: Record<string, string>; baseURL?: string }>(
    (options) => ({ ...options, baseURL: "/fn" }),
    own,
  )
  expect(used).toEqual({ headers: { "x-own": "1" }, baseURL: "/fn" })
  expect(used.headers).toBe(own.headers)
})

test("the key of a call with merged defaults is the core fetchKey and holds neither cookie nor authorization", () => {
  const options = resolveCallOptions(
    { headers: { "x-k": "1", cookie: "sid=secret", authorization: "Bearer t" }, baseURL: "/api" },
    { query: { a: 1 } } as never,
  )
  const key = fetchKey("/todos", options)
  expect(key).toBe(fetchKey("/todos", { baseURL: "/api", query: { a: 1 }, headers: { "x-k": "1" } }))
  expect(key).not.toContain("secret")
  expect(key).not.toContain("Bearer")
})

test("pending is true while pending, and while idle without data only under pendingWhenIdle", () => {
  const app = (pendingWhenIdle?: boolean) =>
    createAppContext({
      state: createState(),
      config: { public: {}, ...(pendingWhenIdle === undefined ? {} : { pendingWhenIdle }) },
      head: createHead(),
    })
  const idle = { status: "idle", data: undefined } as const
  expect(isPending(app(), { status: "pending", data: undefined })).toBe(true)
  expect(isPending(app(), idle)).toBe(false)
  expect(isPending(app(true), idle)).toBe(true)
  expect(isPending(app(true), { status: "idle", data: [] })).toBe(false)
  expect(isPending(app(true), { status: "success", data: undefined })).toBe(false)
  expect(isPending(app(true), { status: "error", data: undefined })).toBe(false)
})

test("the call's own objects keep their identity, so a reactive query or body goes on tracking; only the defaults are copied", () => {
  const live = new Proxy({ page: 1 }, {})
  const defaults = { query: { fixed: "f" }, headers: { "x-k": "1" } }
  const alone = mergeCallOptions({ baseURL: "/api" }, { query: live, body: live })
  expect(alone.query).toBe(live)
  expect(alone.body).toBe(live)
  const both = mergeCallOptions(defaults, { query: live }) as unknown as { query: () => unknown }
  live.page = 2
  expect(both.query()).toEqual({ fixed: "f", page: 2 })
  const copied = mergeCallOptions(defaults, {}) as typeof defaults
  expect(copied.query).not.toBe(defaults.query)
})
