import { expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { defineHandler } from "../runtime/function.ts"
import { refresh } from "../runtime/refresh.ts"
import { cacheFork } from "./cache.ts"
import { sharedRequestContext, type RequestStore } from "./context.ts"
import { createEvent, type HamurEvent } from "./event.ts"
import { $fetch, createFetch, setAppFetch } from "./fetch.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { clearMemo, memo, memoized } from "./memo.ts"

const context = sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!
const inRequest = <R>(event: HamurEvent, fn: () => R): R => context.run({ event }, fn)
const newEvent = () => createEvent(new Request("http://localhost/page", { headers: { cookie: "sid=1" } }))

test("memo(fn) runs once per request for the same arguments, again for other arguments and in another request", async () => {
  let runs = 0
  const getUser = memo(async (id: number) => ({ id, run: ++runs }))
  const first = newEvent()
  const [a, b, c] = await inRequest(first, () => Promise.all([getUser(1), getUser(1), getUser(2)]))
  expect(a).toBe(b)
  expect([a.run, c.run, runs]).toEqual([1, 2, 2])
  expect(await inRequest(first, () => getUser(1))).toBe(a)
  expect((await inRequest(newEvent(), () => getUser(1))).run).toBe(3)
})

test("memo(fn) outside a request runs fn every time", async () => {
  let runs = 0
  const count = memo(() => ++runs)
  expect([await count(), await count()]).toEqual([1, 2])
})

test("concurrent identical calls share one promise until it settles", async () => {
  const gate = Promise.withResolvers<string>()
  let runs = 0
  const slow = memo(() => (runs++, gate.promise))
  const event = newEvent()
  const calls = inRequest(event, () => [slow(), slow(), slow()])
  expect(runs).toBe(1)
  gate.resolve("done")
  expect(await Promise.all(calls)).toEqual(["done", "done", "done"])
  expect(runs).toBe(1)
})

test("a rejection reaches every call that joined it and is dropped, so the next call runs again", async () => {
  const gate = Promise.withResolvers<string>()
  let runs = 0
  const flaky = memo(() => (++runs === 1 ? gate.promise : "ok"))
  const event = newEvent()
  const [one, two] = inRequest(event, () => [
    flaky().catch((error: Error) => error.message),
    flaky().catch((error: Error) => error.message),
  ])
  gate.reject(new Error("down"))
  expect([await one, await two]).toEqual(["down", "down"])
  expect(await inRequest(event, () => flaky())).toBe("ok")
  expect(runs).toBe(2)
})

test("an argument the serializer refuses rejects with its coded error", async () => {
  const echo = memo((value: unknown) => value)
  expect(await inRequest(newEvent(), () => echo(() => 1)).catch((error) => error)).toBeInstanceOf(DiagnosticError)
})

test("clearMemo and a cache fork: a cleared memo runs again, and a fork starts with its own empty memo", async () => {
  let runs = 0
  const event = newEvent()
  const run = (on: HamurEvent) => memoized(on, "owner", "key", async () => ++runs)
  expect([await run(event), await run(event)]).toEqual([1, 1])
  const fork = cacheFork(event, [])
  expect([await run(fork), await run(fork), await run(event)]).toEqual([2, 2, 1])
  clearMemo(event)
  expect([await run(event), await run(fork)]).toEqual([3, 2])
})

test("a memoized call leaves an event of an app without page reads alone, one made by hand without a response too", async () => {
  const event = newEvent()
  const bare = { request: event.request } as HamurEvent
  for (const on of [event, bare]) expect(await memoized(on, "owner", "key", async () => "value")).toBe("value")
  expect([Object.hasOwn(event, "response"), "response" in bare]).toEqual([false, false])
})

function users() {
  let runs = 0
  const getUser = defineHandler({ method: "GET", handler: (id: number) => ({ id, run: ++runs }) })
  const rename = defineHandler({ handler: () => "renamed" })
  return { getUser, rename, runs: () => runs }
}

test("an in-process GET handler call runs once per request for the same input; the caller gets the same value object", async () => {
  const { getUser, runs } = users()
  const event = newEvent()
  const [a, b] = await Promise.all([getUser(1, { event }), getUser(1, { event })])
  expect(a).toBe(b)
  expect((await getUser(2, { event })).run).toBe(2)
  expect(await inRequest(event, () => getUser(1))).toBe(a)
  expect((await getUser(1, { event: newEvent() })).run).toBe(3)
  expect(runs()).toBe(3)
})

test("an in-process call of a handler that is not GET, and refresh(event, fn, input), clear the memo", async () => {
  const { getUser, rename, runs } = users()
  const event = newEvent()
  await getUser(1, { event })
  await getUser(1, { event })
  expect(await rename(undefined, { event })).toBe("renamed")
  await getUser(1, { event })
  expect(runs()).toBe(2)
  await refresh(event, getUser, 1)
  await getUser(1, { event })
  expect(runs()).toBe(3)
})

test("a read that ran alongside a mutation is not served after it: a parallel load cannot hand the page a stale getUser()", async () => {
  let name = "old"
  const gate = Promise.withResolvers<void>()
  const getUser = defineHandler({ method: "GET", handler: () => ({ name }) })
  const updateUser = defineHandler({
    async handler(next: string) {
      await gate.promise
      name = next
    },
  })
  const event = newEvent()
  const page = (async () => {
    await updateUser("new", { event })
    return getUser(undefined, { event })
  })()
  const layout = await getUser(undefined, { event })
  gate.resolve()
  expect(layout.name).toBe("old")
  expect((await page).name).toBe("new")
})

test("a request-bound fetch call that is not GET or HEAD clears the memo, for the fetch and for GET handlers", async () => {
  let value = 1
  const app = async (request: Request) =>
    request.method === "POST" ? (value++, new Response(null, { status: 204 })) : Response.json({ value })
  const event = newEvent()
  const fetch = createFetch({ local: () => app, event })
  const getValue = defineHandler({ method: "GET", handler: () => ({ value }) })
  expect(await fetch("/api/value")).toEqual({ value: 1 })
  expect(await getValue(undefined, { event })).toEqual({ value: 1 })
  await fetch("/api/value", { method: "POST" })
  expect(await fetch("/api/value")).toEqual({ value: 2 })
  expect(await getValue(undefined, { event })).toEqual({ value: 2 })
})

test("a GET handler that throws fails every joined call and runs again on the next one", async () => {
  const gate = Promise.withResolvers<void>()
  let runs = 0
  const getUser = defineHandler({
    method: "GET",
    async handler() {
      if (++runs === 1) await gate.promise.then(() => Promise.reject(new Error("db down")))
      return "ada"
    },
  })
  const event = newEvent()
  const calls = [getUser(undefined, { event }), getUser(undefined, { event })].map((call) =>
    call.catch((error: Error) => error.message),
  )
  gate.resolve()
  expect(await Promise.all(calls)).toEqual(["db down", "db down"])
  expect(await getUser(undefined, { event })).toBe("ada")
  expect(runs).toBe(2)
})

test("a GET handler called on a cache fork reads the fork's memo, not the request's", async () => {
  const { getUser, runs } = users()
  const event = newEvent()
  const fork = cacheFork(event, [])
  const own = await getUser(1, { event })
  const forked = await getUser(1, { event: fork })
  expect(forked).not.toBe(own)
  expect(await getUser(1, { event: fork })).toBe(forked)
  expect(runs()).toBe(2)
})

function counted() {
  const seen: string[] = []
  const app = async (request: Request) => {
    seen.push(
      `${request.method} ${new URL(request.url).pathname} ${request.headers.get("cookie")} ${request.headers.get("x-mode")}`,
    )
    const status = new URL(request.url).pathname === "/fail" ? 500 : 200
    return Response.json({ n: seen.length }, { status })
  }
  return { seen, app }
}

test("the request-bound fetch memoizes GET and HEAD: one call to the app, a new Response per caller, responseType per call", async () => {
  const { seen, app } = counted()
  const event = newEvent()
  const fetch = createFetch({ local: () => app, event })
  const other = createFetch({ local: () => app, event })
  const [json, text] = await Promise.all([fetch("/api/me"), fetch("/api/me", { responseType: "text" })])
  expect(json).toEqual({ n: 1 })
  expect(text).toBe('{"n":1}')
  const [one, two] = await Promise.all([fetch.raw("/api/me"), other.raw("/api/me")])
  expect(one.response).not.toBe(two.response)
  expect(one.data).toEqual({ n: 1 })
  expect(await fetch("/api/me", { method: "HEAD" })).toBeUndefined()
  await fetch("/api/me", { method: "HEAD" })
  expect(seen).toEqual(["GET /api/me sid=1 null", "HEAD /api/me sid=1 null"])
})

test("the fetch key holds the final URL and the headers sent; a signal, a stream, POST and another request are not shared", async () => {
  const { seen, app } = counted()
  const event = newEvent()
  const fetch = createFetch({ local: () => app, event })
  await fetch("/api/me", { query: { a: 1 } })
  await fetch("/api/me?a=1")
  await fetch("/api/me", { headers: { "x-mode": "b" } })
  await fetch("/api/me", { signal: new AbortController().signal })
  await (await fetch<ReadableStream>("/api/me", { responseType: "stream" })).cancel()
  await fetch("/api/me", { method: "POST" })
  await createFetch({ local: () => app, event: newEvent() })("/api/me")
  expect(seen).toEqual([
    "GET /api/me sid=1 null",
    "GET /api/me sid=1 b",
    "GET /api/me sid=1 null",
    "GET /api/me sid=1 null",
    "POST /api/me sid=1 null",
    "GET /api/me sid=1 null",
  ])
})

test("a fetch answer that is not 2xx reaches the calls that joined it and is not kept", async () => {
  const { seen, app } = counted()
  const event = newEvent()
  const fetch = createFetch({ local: () => app, event })
  const statuses = await Promise.all(
    [fetch("/fail", { retry: 0 }), fetch("/fail", { retry: 0 })].map((call) =>
      call.catch((error: { status: number }) => error.status),
    ),
  )
  expect(statuses).toEqual([500, 500])
  await fetch("/fail", { retry: 0 }).catch(() => {})
  expect(seen).toHaveLength(2)
})

test("the global $fetch is not request-bound and memoizes nothing", async () => {
  const { seen, app } = counted()
  setAppFetch(app)
  try {
    await inRequest(newEvent(), async () => {
      await $fetch("/api/me")
      await $fetch("/api/me")
    })
  } finally {
    setAppFetch(undefined)
  }
  expect(seen).toHaveLength(2)
})
