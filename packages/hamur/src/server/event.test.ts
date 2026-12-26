import { deferred, requestOf, type DeferredRequest } from "../shared/request-input.ts"
import {
  cacheTagsOf,
  collectCacheTags,
  isPrerender,
  markPrerender,
  markNotFound,
  isMarkedNotFound,
  markFullPayload,
  isFullPayload,
} from "../shared/prerender.ts"
import { callerOf, linkRequest } from "./telemetry/request-id.ts"
import { linkTrace, startTrace, type Tracer } from "./telemetry/trace.ts"
import { clientOf, linkTenant } from "./tenant-source.ts"
import { expect, test } from "bun:test"
import { defineHandler } from "../runtime/function.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { bunServe } from "../presets/bun-sockets.ts"
import { after } from "./after.ts"
import {
  createEvent,
  eventSettings,
  requestEvent,
  inputOf,
  eventInternals,
  isEvent,
  writtenHeaders,
  type HamurEvent,
} from "./event.ts"
import type { LazyServerRoute } from "./routes.ts"
import { getRequestIP } from "./utils.ts"

const request = (path = "/a?x=1", headers: Record<string, string> = {}) =>
  new Request(`http://localhost${path}`, { headers })

const app = (
  handler: (event: HamurEvent) => unknown,
  options: Partial<Parameters<typeof createAppHandler>[0]> & { raw?: boolean } = {},
) => {
  const { raw = false, ...rest } = options
  const fn = defineHandler({ raw, handler: (_: unknown, { event }: { event: HamurEvent }) => handler(event) } as never)
  const route: LazyServerRoute = {
    name: "plain",
    path: "/plain",
    method: "GET",
    fn: { id: "0123456789abcdef", name: "plain", file: "server/plain.ts", export: "plain", raw },
    handler: async () => ({ default: fn }),
  }
  return createAppHandler({
    routes: [],
    serverRoutes: [route],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    server: { logLevel: "silent" },
    ...rest,
  })
}

/** How many of each global the work makes with `new`. */
async function made(work: () => unknown): Promise<Record<string, number>> {
  const scope = globalThis as unknown as Record<string, new (...args: unknown[]) => object>
  const names = ["URL", "Headers", "AbortController"]
  const real = names.map((name) => scope[name]!)
  const counts: Record<string, number> = Object.fromEntries(names.map((name) => [name, 0]))
  names.forEach((name, at) => {
    scope[name] = new Proxy(real[at]!, {
      construct(target, args) {
        counts[name]!++
        return Reflect.construct(target, args)
      },
    })
  })
  try {
    await work()
  } finally {
    names.forEach((name, at) => (scope[name] = real[at]!))
  }
  return counts
}

test("an event makes no URL and no Headers before a field is read", async () => {
  const asked = request()
  expect(await made(() => createEvent(asked))).toEqual({ URL: 0, Headers: 0, AbortController: 0 })
  expect(
    await made(() => {
      const event = createEvent(asked)
      expect([event.url === event.url, event.response.headers === event.response.headers]).toEqual([true, true])
    }),
  ).toEqual({ URL: 1, Headers: 1, AbortController: 0 })
})

for (const raw of [false, true])
  test(`a repeated ${raw ? "raw " : ""}GET reuses the exact match across queries without allocating a URL`, async () => {
    const handler = app(() => ({ ok: true }), { raw })
    await handler.fetch(request("/plain"))
    const asked = request("/plain")
    let response!: Response
    const counts = await made(async () => (response = await handler.fetch(asked)))
    expect(counts).toEqual({ URL: 0, Headers: 0, AbortController: 0 })
    const queried = request("/plain?name=ada")
    expect(await made(() => handler.fetch(queried))).toEqual({ URL: 0, Headers: 0, AbortController: 0 })
    const other = new Request("http://other.example/plain?name=ada")
    expect(await made(() => handler.fetch(other))).toEqual({ URL: 1, Headers: 0, AbortController: 0 })
    expect(response.headers.get("content-type")).toStartWith("application/json")
    expect(await response.json()).toEqual({ ok: true })
  })

test("a field is the same at every read, and takes an assigned value before and after its first read", () => {
  const event = createEvent(request())
  for (const key of ["url", "params", "context", "response", "waitUntil"] as const) {
    expect(event[key]).toBe(event[key] as never)
    expect(key in event).toBe(true)
  }
  const other = createEvent(request())
  const url = new URL("http://localhost/b")
  const headers = new Headers({ "x-a": "1" })
  for (const target of [event, other]) {
    target.url = url
    target.params = { id: "1" }
    target.context = { user: "ada" }
    target.response.headers = headers
    expect([target.url, target.params, target.context, target.response.headers]).toEqual([
      url,
      { id: "1" },
      { user: "ada" },
      headers,
    ])
  }
})

test("event.response keeps its headers when the assigned object has none, and takes those it has", () => {
  const event = createEvent(request())
  const { headers } = event.response
  event.response = { ...event.response, status: 202 }
  expect([event.response.status, event.response.headers === headers]).toEqual([202, true])
  const own = new Headers()
  event.response = { status: 200, headers: own }
  expect(event.response.headers).toBe(own)
})

test("destructured fields work: waitUntil keeps its event", async () => {
  const kept: Promise<unknown>[] = []
  const { waitUntil, url } = createEvent(request(), { waitUntil: (promise) => void kept.push(promise) })
  waitUntil(Promise.resolve("done"))
  expect(url.pathname).toBe("/a")
  expect(await Promise.all(kept)).toEqual(["done"])
})

test("event.url is the URL of the first request when event.request was replaced before the first read", () => {
  const event = createEvent(request())
  event.request = request("/other")
  expect(event.url.href).toBe("http://localhost/a?x=1")
})

test("event.url is the target's after a rewrite, read before it or not", async () => {
  const seen: string[] = []
  const handler = app((event) => (seen.push(event.url.pathname), { ok: true }), {
    routeRules: { "/old": { rewrite: "/plain" } },
  })
  await handler.fetch(request("/old"))
  handler.hooks.hook("request", (event) => void seen.push(event.url.pathname))
  await handler.fetch(request("/old"))
  expect(seen).toEqual(["/plain", "/old", "/plain"])
})

test("event.context has htmlLimitedBot at its first read, by the user-agent of the first request", async () => {
  const seen: unknown[] = []
  const handler = app((event) => (seen.push(event.context.htmlLimitedBot), { ok: true }), { htmlLimitedBots: /slurp/ })
  await handler.fetch(request("/plain", { "user-agent": "slurp" }))
  await handler.fetch(request("/plain", { "user-agent": "other" }))
  expect(seen).toEqual([true, undefined])
})

test("getRequestIP inside after() gives the client's address", async () => {
  let done!: (address: string | undefined) => void
  const address = new Promise<string | undefined>((resolve) => (done = resolve))
  const handler = app((event) => (after(event, () => done(getRequestIP(event))), { ok: true }))
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", ...bunServe(handler, { maxPayloadLength: 1024 }) })
  try {
    await (await fetch(new URL("/plain", server.url))).text()
    expect(await address).toBe("127.0.0.1")
  } finally {
    await server.stop(true)
  }
})

test("the own keys of an event are method and runtime", () => {
  const event = createEvent(request())
  void [event.url, event.params, event.context, event.response, event.waitUntil]
  expect(Object.keys(event)).toEqual(["method", "runtime"])
})

test("a plain object is an event with the default internals once they are asked for", () => {
  const headers = new Headers({ "x-a": "1" })
  const event = { request: request(), response: { status: 200, headers } } as unknown as HamurEvent
  expect(isEvent(event)).toBe(false)
  expect(eventInternals(event)).toMatchObject({ settings: { trustProxy: false }, maxBodySize: 1048576, answer: {} })
  expect(eventInternals(event)).toBe(eventInternals(event))
  expect([isEvent(event), isEvent(createEvent(request()))]).toEqual([true, true])
  expect(writtenHeaders(event)).toBe(headers)
})

test("the prototype gives the native request and accepts a replacement", () => {
  const first = Object.assign(request(), { materialize: () => request("/wrong") })
  const event = createEvent(first)
  expect("request" in event).toBe(true)
  expect(Object.hasOwn(event, "request")).toBe(false)
  expect(event.request).toBe(first)
  expect(inputOf(event)).toBe(first)
  const other = request("/other")
  event.request = other
  expect(inputOf(event)).toBe(other)
  expect(event.request).toBe(other)
  expect(eventInternals(event).native).toBe(first)
  expect(inputOf({ ...event, request: first })).toBe(first)
})

test("marks belong to the first real request, never its input, clone or replacement", () => {
  let made: Request | undefined
  const input: DeferredRequest = {
    [deferred]: true,
    url: "http://localhost/first",
    method: "GET",
    body: null,
    headers: new Headers(),
    signal: new AbortController().signal,
    current: () => made,
    materialize: () => (made ??= new Request(input.url)),
  }
  const event = requestEvent(input, eventSettings({}), {})
  const tracer = { options: { sample: 0 } } as Tracer
  const marks = (value: Request | DeferredRequest) => [
    callerOf(value),
    clientOf(value),
    startTrace(tracer, value).traceId,
    isPrerender(value),
    isMarkedNotFound(value),
    isFullPayload(value),
    cacheTagsOf(value),
  ]
  const empty = [undefined, undefined, undefined, false, false, false, undefined]
  expect(marks(inputOf(event))).toEqual(empty)
  expect(made).toBeUndefined()
  const real = requestOf(input)
  expect(event.request).toBe(real)
  const caller = createEvent(request())
  linkRequest(real, caller)
  linkTenant(real, caller)
  linkTrace(real, { sampled: false, traceId: "parent" })
  markPrerender(real)
  markNotFound(real)
  markFullPayload(real)
  collectCacheTags(real).push("a")
  expect(marks(inputOf(event))).toEqual([caller, caller, "parent", true, true, true, ["a"]])
  expect(marks(real.clone())).toEqual(empty)
  event.request = request("/other")
  expect(marks(inputOf(event))).toEqual(empty)
  expect(requestOf(eventInternals(event).native)).toBe(real)
})
