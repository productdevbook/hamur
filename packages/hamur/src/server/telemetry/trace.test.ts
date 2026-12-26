import { AsyncLocalStorage } from "node:async_hooks"
import { afterEach, expect, spyOn, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../../tests/utils/app.ts"
import type { AppContext } from "../../app/app.ts"
import type { HeadInput } from "../../config/types.ts"
import { redirect } from "../../app/redirect.ts"
import type { LayoutLoader } from "../../app/routes.ts"
import { build } from "../../build/build.ts"
import { createContext } from "../../build/context.ts"
import { defineHandler, nameServerFunction } from "../../runtime/function.ts"
import { createAppHandler, type AppHandlerOptions, type LazyRoute } from "../../runtime/handler.ts"
import { markPrerender } from "../../shared/prerender.ts"
import { cachedHandler, defineCachedFunction } from "../cache.ts"
import { createEvent, type HamurEvent } from "../event.ts"
import { $fetch } from "../fetch.ts"
import { eventHandler, runHandler } from "../handler.ts"
import type { HamurServer } from "../plugin.ts"
import type { LogRecord } from "../../log/index.ts"
import { useStorage } from "../storage/index.ts"
import { NOOP_SPAN, RecordingSpan, withSpan, type ReadonlySpan } from "./trace.ts"
import type { RequestStore } from "../context.ts"
import { rawRoutes, rootPlugins } from "../../../../../tests/utils/route.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../config/use.ts"))

const TRACE = "4bf92f3577b34da6a3ce929d0e0e4736"
const PARENT = "00f067aa0ba902b7"
const HEAD: HeadInput = { meta: [{ charset: "utf-8" }, { name: "viewport", content: "width=device-width" }] }

const restore: Array<{ mockRestore(): void }> = []
const apps: FakeApp[] = []
afterEach(async () => {
  for (const spy of restore.splice(0)) spy.mockRestore()
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const serverRoute = (name: string, path: string, run: (event: HamurEvent) => unknown) => ({
  name,
  path,
  handler: async () => ({ default: eventHandler(run) }),
})

const pageRoute = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

const fetchingAdapter = (url: string) => ({
  render: async (ctx: { app?: unknown }) => {
    const app = ctx.app as AppContext
    app.asyncData.fetch("fetched", () => app.fetch!(url))
    return { body: "<p>page</p>" }
  },
})

/** A handler with tracing on and a memory exporter added by a server plugin; `request` reads the body and flushes through `close()`. */
function traced(
  options: Partial<AppHandlerOptions> = {},
  tracing: NonNullable<AppHandlerOptions["server"]>["tracing"] = { sample: 1 },
  context = true,
) {
  const spans: ReadonlySpan[] = []
  const exporter = {
    name: "spans",
    load: async () => ({
      default: (server: HamurServer) =>
        void server.addSpanExporter({ export: async (batch) => void spans.push(...batch) }),
    }),
  }
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    head: HEAD,
    ...options,
    serverRoot: [...rootPlugins([exporter as never]), ...(options.serverRoot ?? [])],
    server: { ...options.server, tracing },
    ...(context ? { asyncContext: () => new AsyncLocalStorage<RequestStore>() } : {}),
  })
  async function request(path: string, init?: RequestInit) {
    const response = await handler.fetch(new Request(`http://localhost${path}`, init))
    const body = await response.text()
    await handler.close()
    return { response, body }
  }
  const named = (name: string) => spans.filter((span) => span.name === name)
  const one = (name: string) => {
    const found = named(name)
    expect([name, found.length]).toEqual([name, 1])
    return found[0]!
  }
  return { handler, spans, request, named, one }
}

const page = (path: string, headers: Record<string, string> = {}) =>
  ({ headers: { accept: "text/html", ...headers } }) as RequestInit

function blogApp(seen: Array<string | null> = []) {
  return {
    routes: [
      {
        ...pageRoute("blog-slug", "/blog/:slug"),
        ...readsTable({ post: readHandler("blogPost", () => ({ title: "a" })) }),
      },
    ],
    middleware: [{ name: "auth", load: async () => ({ default: () => undefined }) }],
    adapter: fetchingAdapter("/api/x?q=1"),
    adapterName: "fake",
    serverRoutes: rawRoutes([
      serverRoute("x", "/api/x", (event) => (seen.push(event.request.headers.get("traceparent")), { ok: true })),
    ]),
  }
}

test("on cloudflare the request span carries cloud.provider and cloudflare.ray from cf-ray; elsewhere and without the header it does not", async () => {
  const route = { serverRoutes: rawRoutes([serverRoute("hello", "/api/hello", () => ({ ok: true }))]) }
  const cloudflare = traced({ ...route, runtime: { name: "cloudflare" }, lifetime: "request", startup: "request" })
  await cloudflare.request("/api/hello", { headers: { "cf-ray": "8a1b2c3d4e5f6071-FRA" } })
  const attributes = cloudflare.one("GET /api/hello").attributes
  expect(attributes["cloud.provider"]).toBe("cloudflare")
  expect(attributes["cloudflare.ray"]).toBe("8a1b2c3d4e5f6071-FRA")
  const bare = traced({ ...route, runtime: { name: "cloudflare" }, lifetime: "request", startup: "request" })
  await bare.request("/api/hello")
  expect(bare.one("GET /api/hello").attributes["cloud.provider"]).toBe("cloudflare")
  expect(bare.one("GET /api/hello").attributes).not.toHaveProperty("cloudflare.ray")
  const other = traced({ ...route, runtime: { name: "bun" } })
  await other.request("/api/hello", { headers: { "cf-ray": "8a1b2c3d4e5f6071-FRA" } })
  expect(Object.keys(other.one("GET /api/hello").attributes).filter((key) => key.startsWith("cloud"))).toEqual([])
})

test("one sampled page gives the spans of the table under one trace, without the query string", async () => {
  const { spans, request, one } = traced(blogApp())
  const { response } = await request("/blog/a?secret=1", page("/blog/a", { "user-agent": "test-agent" }))
  expect(response.status).toBe(200)
  expect(spans).toHaveLength(8)
  const root = one("GET /blog/:slug")
  expect(root.kind).toBe("server")
  expect(root.parentSpanId).toBeUndefined()
  expect(root.status).toEqual({ code: "unset" })
  expect(root.attributes).toEqual({
    "http.request.method": "GET",
    "url.path": "/blog/a",
    "url.scheme": "http",
    "http.route": "/blog/:slug",
    "http.response.status_code": 200,
    "server.address": "localhost",
    "hamur.request.id": response.headers.get("x-request-id")!,
    "user_agent.original": "test-agent",
  })
  expect(root.traceId).toMatch(/^[0-9a-f]{32}$/)
  expect(root.spanId).toMatch(/^[0-9a-f]{16}$/)
  const children = {
    "route middleware auth": { "hamur.middleware": "auth" },
    "read post": { "hamur.route.name": "blog-slug", "hamur.function": "posts.ts#blogPost" },
    "render blog-slug": { "hamur.route.name": "blog-slug", "hamur.adapter": "fake", "hamur.render.stream": false },
  }
  for (const [name, attributes] of Object.entries(children)) {
    const span = one(name)
    expect([name, span.kind, span.parentSpanId, span.attributes]).toEqual([name, "internal", root.spanId, attributes])
  }
  const client = spans.find((span) => span.kind === "client")!
  expect([client.name, client.parentSpanId]).toEqual(["GET", root.spanId])
  expect(client.attributes).toEqual({
    "http.request.method": "GET",
    "hamur.fetch.local": true,
    "url.full": "http://localhost/api/x",
    "server.address": "localhost",
    "server.port": 80,
    "http.response.status_code": 200,
  })
  const inner = one("GET /api/x")
  expect([inner.kind, inner.parentSpanId]).toEqual(["server", client.spanId])
  expect(one("handler /api/x")).toMatchObject({ parentSpanId: inner.spanId, attributes: { "http.route": "/api/x" } })
  expect(new Set(spans.map((span) => span.traceId))).toEqual(new Set([root.traceId]))
  for (const span of spans) expect(span.endTime).toBeGreaterThanOrEqual(span.startTime)
  const text = JSON.stringify(spans)
  expect(text).not.toContain("secret")
  expect(text).not.toContain("q=1")
})

type ReadHandler = ((input: unknown, init: { event: HamurEvent }) => Promise<unknown>) & { id: string }

function readHandler(id: string, handler: () => unknown): ReadHandler {
  const fn = defineHandler({ method: "GET", handler } as never)
  nameServerFunction(fn, { id, label: `posts.ts#${id}`, url: `/_hamur/fn/${id}` })
  return fn as unknown as ReadHandler
}

const readsTable = (declared: Record<string, ReadHandler>, lazy = false) => ({
  reads: Object.fromEntries(
    Object.entries(declared).map(([name, { id }]) => [name, { h: id, ...(lazy ? { lazy: true as const } : {}) }]),
  ),
  readHandlers: Object.fromEntries(Object.entries(declared).map(([name, fn]) => [name, async () => fn])),
})

const readsLayout = (declared: Record<string, ReadHandler>): LayoutLoader =>
  Object.assign(async () => ({ default: "layout" }), readsTable(declared))

test("each read of a page, its layout and a slot is a child of the request span, named by its key", async () => {
  const post = readHandler("getPost", () => withSpan("inside", () => "post"))
  const stock = () => "stock"
  const own = readsTable({ post })
  const { request, one } = traced({
    routes: [
      {
        ...pageRoute("index", "/"),
        component: async () => ({ default: "index", reads: { stock: { fn: stock } } as never }),
        reads: { ...own.reads, stock: { code: true } },
        readHandlers: own.readHandlers,
        slots: {
          side: {
            routes: [{ ...pageRoute("index@side", "/"), ...readsTable({ aside: readHandler("aside", () => 1) }) }],
          },
        },
      },
    ],
    layouts: { default: readsLayout({ user: readHandler("getUser", () => "ada") }) },
  })
  expect((await request("/", page("/"))).response.status).toBe(200)
  const root = one("GET /")
  const expected = {
    "read post": { "hamur.route.name": "index", "hamur.function": "posts.ts#getPost" },
    "read stock": { "hamur.route.name": "index" },
    "read aside": { "hamur.route.name": "index@side", "hamur.function": "posts.ts#aside" },
    "read user": { "hamur.route.name": "layout:default", "hamur.function": "posts.ts#getUser" },
  }
  for (const [name, attributes] of Object.entries(expected)) {
    const span = one(name)
    expect([name, span.kind, span.parentSpanId, span.attributes, span.status]).toEqual([
      name,
      "internal",
      root.spanId,
      attributes,
      { code: "unset" },
    ])
  }
  expect(one("inside").parentSpanId).toBe(root.spanId)
})

test("a read answered without a run makes no span: one shared with the layout or a component, and one the request has a value of", async () => {
  let runs = 0
  const post = readHandler("sharedPost", () => ++runs)
  const known = readHandler("knownPost", () => ++runs)
  const { spans, request } = traced({
    routes: [{ ...pageRoute("index", "/"), ...readsTable({ post, known }) }],
    layouts: { default: readsLayout({ post }) },
    middleware: [
      {
        name: "warm",
        load: async () => ({
          default: async (_to: unknown, _from: unknown, { event }: { event: HamurEvent }) =>
            void (await known(undefined, { event })),
        }),
      },
    ],
    adapter: {
      render: async (ctx: { app?: unknown }) => {
        const { asyncData, event } = ctx.app as AppContext
        asyncData.fetch("component", () => post(undefined, { event: event! }))
        await asyncData.settled()
        return { body: "<p>page</p>" }
      },
    },
  })
  expect((await request("/", page("/"))).response.status).toBe(200)
  expect(runs).toBe(2)
  expect(spans.filter(({ name }) => name.startsWith("read ")).map(({ name }) => name)).toEqual(["read post"])
})

test("a read that redirects ends its span without an error; one that throws records the exception", async () => {
  const away = readHandler("away", () => {
    throw redirect("/login")
  })
  const broken = readHandler("broken", () => {
    throw new Error("no stock")
  })
  const { request, one } = traced({
    routes: [
      { ...pageRoute("moved", "/moved"), ...readsTable({ away }) },
      { ...pageRoute("broken", "/broken"), ...readsTable({ broken }) },
    ],
    server: { logLevel: "silent" },
  })
  expect((await request("/moved", page("/moved"))).response.status).toBe(302)
  expect(one("read away")).toMatchObject({ status: { code: "unset" }, events: [] })
  expect((await request("/broken", page("/broken"))).response.status).toBe(500)
  expect(one("read broken").status.code).toBe("error")
  expect(one("read broken").events.map(({ name }) => name)).toEqual(["exception"])
})

test("the span of a lazy read ends when its value settles", async () => {
  let release!: (value: string) => void
  const late = readHandler("late", () => new Promise<string>((resolve) => (release = resolve)))
  const { handler, named, one } = traced({
    routes: [{ ...pageRoute("index", "/"), ...readsTable({ late }, true) }],
  })
  const response = await handler.fetch(new Request("http://localhost/", page("/")))
  await handler.close()
  expect(named("GET /")).toHaveLength(1)
  expect(named("read late")).toEqual([])
  const before = performance.timeOrigin + performance.now()
  release("later")
  expect(await response.text()).toContain("later")
  await handler.close()
  expect(one("read late").endTime).toBeGreaterThanOrEqual(before)
})

test("the reads of a request that is not sampled make no span", async () => {
  let runs = 0
  const { spans, request } = traced({
    routes: [{ ...pageRoute("index", "/"), ...readsTable({ post: readHandler("unsampled", () => ++runs) }) }],
  })
  await request("/", page("/", { traceparent: `00-${TRACE}-${PARENT}-00` }))
  expect([runs, spans]).toEqual([1, []])
})

test("an incoming sampled traceparent is the parent of the request span", async () => {
  const seen: Array<string | null> = []
  const { spans, request, one } = traced(blogApp(seen))
  await request("/blog/a", page("/blog/a", { traceparent: `00-${TRACE}-${PARENT}-01`, tracestate: "rojo=1" }))
  const root = one("GET /blog/:slug")
  expect([root.traceId, root.parentSpanId]).toEqual([TRACE, PARENT])
  expect(spans.every((span) => span.traceId === TRACE)).toBe(true)
  const client = spans.find((span) => span.kind === "client")!
  expect(seen).toEqual([`00-${TRACE}-${client.spanId}-01`])
})

test("flag 00 records nothing, and the in-process call still gets traceparent with 00", async () => {
  const seen: Array<string | null> = []
  const { spans, request } = traced(blogApp(seen))
  const { body } = await request("/blog/a", page("/blog/a", { traceparent: `00-${TRACE}-${PARENT}-00` }))
  expect(spans).toEqual([])
  expect(seen).toEqual([`00-${TRACE}-${PARENT}-00`])
  expect(body).not.toContain('name="traceparent"')
})

test("trustIncoming: false starts a new trace", async () => {
  const { request, one } = traced(blogApp(), { sample: 1, trustIncoming: false })
  await request("/blog/a", page("/blog/a", { traceparent: `00-${TRACE}-${PARENT}-00` }))
  const root = one("GET /blog/:slug")
  expect(root.traceId).not.toBe(TRACE)
  expect(root.parentSpanId).toBeUndefined()
})

test("sample 0 records nothing and sample 1 everything; a ratio compares Math.random() once per request", async () => {
  const random = spyOn(Math, "random").mockReturnValue(0.5)
  restore.push(random)
  for (const [sample, count] of [
    [0, 0],
    [0.4, 0],
    [0.6, 8],
    [1, 8],
  ] as const) {
    const seen: Array<string | null> = []
    const { spans, request } = traced(blogApp(seen), { sample })
    random.mockClear()
    await request("/blog/a", page("/blog/a"))
    expect([sample, spans.length, random.mock.calls.length]).toEqual([sample, count, 1])
    expect(seen).toHaveLength(1)
    if (count === 0) expect(seen).toEqual([null])
  }
})

test("a sampled request reading an existing memory response keeps its storage spans", async () => {
  const path = "/api/cached"
  let calls = 0
  const cached = cachedHandler(() => String(++calls), { maxAge: 60, getKey: () => path })
  await runHandler(cached, createEvent(new Request("http://localhost" + path)))
  const app = traced({ serverRoutes: rawRoutes([serverRoute("cached", path, (event) => runHandler(cached, event))]) })
  expect((await app.request(path)).body).toBe("1")
  expect(calls).toBe(1)
  expect(app.named("storage.getItem cache")).toHaveLength(1)
  expect(app.named("storage.getItems cache")).toHaveLength(1)
})

test("with the async context, storage and cached functions make spans; without one they make none and the rest are unchanged", async () => {
  const key = `trace-${crypto.randomUUID()}`
  const cached = defineCachedFunction(
    async function traceValue() {
      return 1
    },
    { maxAge: 60, getKey: () => key, tags: [key] },
  )
  const options = {
    serverRoutes: rawRoutes([
      serverRoute("store", "/api/store", async () => {
        await useStorage("cache").getItem("k")
        return { first: await cached(), second: await cached() }
      }),
    ]),
  }
  const withContext = traced(options)
  await withContext.request("/api/store")
  const root = withContext.one("GET /api/store")
  const caches = withContext.named("cache traceValue")
  expect(caches.map((span) => [span.parentSpanId, span.attributes])).toEqual([
    [
      root.spanId,
      {
        "hamur.cache.name": "traceValue",
        "hamur.cache.hit": false,
        "hamur.cache.stale": false,
        "hamur.cache.status": "MISS",
      },
    ],
    [
      root.spanId,
      {
        "hamur.cache.name": "traceValue",
        "hamur.cache.hit": true,
        "hamur.cache.stale": false,
        "hamur.cache.status": "HIT",
      },
    ],
  ])
  expect(withContext.named("storage.getItems cache").length).toBeGreaterThanOrEqual(2)
  const reads = withContext.named("storage.getItem cache")
  expect(reads.length).toBeGreaterThanOrEqual(3)
  expect(reads[0]!.attributes).toEqual({ "hamur.storage.mount": "cache", "hamur.storage.operation": "getItem" })
  expect(withContext.named("storage.setItem cache")).toHaveLength(1)

  const without = traced(options, { sample: 1 }, false)
  await without.request("/api/store")
  expect(without.spans.map((span) => span.name).sort()).toEqual([
    "GET /api/store",
    "function store",
    "handler /api/store",
  ])
})

test("propagate lists the origins a network $fetch sends traceparent to; a caller's own header wins", async () => {
  const calls: Array<[string, string | null]> = []
  const network = spyOn(globalThis, "fetch").mockImplementation((async (input: string, init?: RequestInit) => {
    calls.push([String(input), new Headers(init?.headers).get("traceparent")])
    return new Response("{}", { headers: { "content-type": "application/json" } })
  }) as unknown as typeof fetch)
  restore.push(network)
  const own = `00-${TRACE}-${PARENT}-01`
  const { request, named, one } = traced(
    {
      serverRoutes: rawRoutes([
        serverRoute("out", "/api/out", async () => {
          await $fetch("https://api.example/a?token=x")
          await $fetch("https://other.example/b")
          await $fetch("https://api.example/c", { headers: { traceparent: own } })
          return "ok"
        }),
      ]),
    },
    { sample: 1, propagate: ["https://api.example"] },
  )
  await request("/api/out")
  const root = one("GET /api/out")
  const clients = named("GET")
  expect(
    clients.map((span) => [span.parentSpanId, span.attributes["url.full"], span.attributes["hamur.fetch.local"]]),
  ).toEqual([
    [root.spanId, "https://api.example/a", false],
    [root.spanId, "https://other.example/b", false],
    [root.spanId, "https://api.example/c", false],
  ])
  expect(calls).toEqual([
    ["https://api.example/a?token=x", `00-${root.traceId}-${clients[0]!.spanId}-01`],
    ["https://other.example/b", null],
    ["https://api.example/c", own],
  ])
})

test("a route that throws marks its handler span error with an exception event; a 404 leaves the request span unset, a 500 sets error", async () => {
  const { request, one, spans } = traced({
    serverRoutes: rawRoutes([
      serverRoute("boom", "/api/boom", () => {
        throw new Error("boom")
      }),
    ]),
  })
  const quiet = spyOn(console, "error").mockImplementation(() => {})
  restore.push(quiet)
  expect((await request("/api/boom", { headers: { accept: "application/json" } })).response.status).toBe(500)
  const handler = one("function boom")
  expect(handler.status).toEqual({ code: "error", message: "boom" })
  expect(handler.events).toEqual([
    {
      name: "exception",
      time: expect.any(Number),
      attributes: {
        "exception.type": "Error",
        "exception.message": "boom",
        "exception.stacktrace": expect.stringContaining("boom"),
      },
    },
  ])
  expect(one("GET /api/boom").status).toEqual({ code: "error" })
  spans.length = 0
  expect((await request("/api/missing", { headers: { accept: "application/json" } })).response.status).toBe(404)
  expect(spans.map((span) => [span.name, span.status])).toEqual([["GET", { code: "unset" }]])
})

/** A stream that sends its first chunk at once and the second after `release()`. */
function gatedStream(first: string, second: string) {
  const encoder = new TextEncoder()
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  let step = 0
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (step++ === 0) return controller.enqueue(encoder.encode(first))
      await gate
      controller.enqueue(encoder.encode(second))
      controller.close()
    },
  })
  return { body, release }
}

test("by default the request span ends when the answer is returned: the body is the route's own object and is never read through a wrapper", async () => {
  const answers: Response[] = []
  const page = gatedStream("<p>a</p>", "<p>b</p>")
  const { handler, one } = traced({
    routes: [pageRoute("index", "/")],
    adapter: { render: async () => ({ body: page.body }) },
    serverRoutes: rawRoutes([
      serverRoute("own", "/api/own", () => {
        const answer = new Response(gatedStream("a", "b").body)
        answers.push(answer)
        return answer
      }),
      serverRoute("empty", "/api/empty", () => null),
    ]),
  })
  const own = await handler.fetch(new Request("http://localhost/api/own"))
  expect(own.body).toBe(answers[0]!.body)
  await handler.close()
  expect(one("GET /api/own").attributes["http.response.status_code"]).toBe(200)
  void own.body!.cancel()

  const streamed = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  await handler.close()
  expect(one("GET /").endTime).toBeLessThanOrEqual(performance.timeOrigin + performance.now())
  expect(one("render index").attributes["hamur.render.stream"]).toBe(true)
  page.release()
  expect(await streamed.text()).toContain("<p>b</p>")

  const empty = await handler.fetch(new Request("http://localhost/api/empty"))
  expect([empty.status, empty.body]).toEqual([204, null])
  await handler.close()
  expect(one("GET /api/empty").attributes["http.response.status_code"]).toBe(204)
})

test("with bodyTiming the request span of a streamed page ends after the last chunk; a fixed body is never wrapped", async () => {
  const page = gatedStream("<p>a</p>", "<p>b</p>")
  const fixed: Response[] = []
  const { handler, named, one } = traced(
    {
      routes: [pageRoute("index", "/")],
      adapter: { render: async () => ({ body: page.body }) },
      serverRoutes: rawRoutes([
        serverRoute("fixed", "/api/fixed", () => {
          const answer = new Response("fixed")
          fixed.push(answer)
          return answer
        }),
        serverRoute("json", "/api/json", () => ({ ok: true })),
      ]),
    },
    { sample: 1, bodyTiming: true },
  )
  const response = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  const reader = response.body!.getReader()
  await reader.read()
  await handler.close()
  expect(named("GET /")).toEqual([])
  const before = performance.timeOrigin + performance.now()
  page.release()
  let text = ""
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
    text += new TextDecoder().decode(chunk.value)
  expect(text).toContain("<p>b</p>")
  await handler.close()
  expect(one("GET /").endTime).toBeGreaterThanOrEqual(before)

  const answer = await handler.fetch(new Request("http://localhost/api/fixed"))
  expect(answer.body).toBe(fixed[0]!.body)
  await handler.fetch(new Request("http://localhost/api/json"))
  await handler.close()
  expect(named("GET /api/fixed")).toHaveLength(1)
  expect(named("GET /api/json")).toHaveLength(1)
})

test("a preset that sends the answer itself ends the request span through afterSend", async () => {
  const { handler, named, one } = traced({ serverRoutes: rawRoutes([serverRoute("x", "/api/x", () => "ok")]) })
  let send!: () => void
  const response = await handler.fetch(new Request("http://localhost/api/x"), { afterSend: (end) => void (send = end) })
  expect(await response.text()).toBe("ok")
  await handler.close()
  expect(named("GET /api/x")).toEqual([])
  send()
  await handler.close()
  expect(one("GET /api/x").attributes["http.response.status_code"]).toBe(200)
})

test("a sampled page carries the traceparent meta after the charset and viewport metas; an swr page and a prerendered one do not", async () => {
  const { handler, spans, request, one } = traced({
    routes: [pageRoute("index", "/"), pageRoute("swr", "/swr")],
    routeRules: { "/swr": { swr: 60 } },
  })
  const { body } = await request("/", page("/"))
  const root = one("GET /")
  const meta = `<meta name="traceparent" content="00-${root.traceId}-${root.spanId}-01">`
  expect(body).toContain(
    `<head><meta charset="utf-8" data-hamur-head><meta name="viewport" content="width=device-width" data-hamur-head>${meta}`,
  )

  const swr = await request("/swr", page("/swr"))
  expect(swr.body).toContain("<p>page</p>")
  expect(swr.body).not.toContain('name="traceparent"')

  const bare = await traced({ routes: [pageRoute("bare", "/bare")], scripts: false }).request("/bare", page("/bare"))
  expect(bare.body).toContain("<p>page</p>")
  expect(bare.body).not.toContain('name="traceparent"')

  spans.length = 0
  const prerendered = await handler.fetch(markPrerender(new Request("http://localhost/", page("/"))))
  expect(await prerendered.text()).not.toContain('name="traceparent"')
  await handler.close()
  expect(spans).toEqual([])
})

test("a prerendered page of a build with tracing on has no traceparent meta", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/live.ts": `export default () => "<h1>live</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/": { prerender: true } }, server: { tracing: { sample: 1, otlp: false } } }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const html = await Bun.file(join(app.root, ".output/public/index.html")).text()
  expect(html).toContain("<h1>home</h1>")
  expect(html).not.toContain("traceparent")
  const script = `const server = (await import(${JSON.stringify(join(app.root, ".output/server/index.mjs"))})).default; const live = await server.fetch(new Request("http://localhost/live", { headers: { accept: "text/html" } })); console.log(await live.text());`
  const run = Bun.spawn([process.execPath, "-e", script], { cwd: app.root, stdout: "pipe", stderr: "inherit" })
  expect(await new Response(run.stdout).text()).toMatch(
    /<meta name="traceparent" content="00-[0-9a-f]{32}-[0-9a-f]{16}-01">/,
  )
})

test("a prerendered page whose read fetches another page in process has no traceparent meta", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `import { read } from "hamur/app";\nimport { readLive } from "#server";\nexport const reads = { inner: read(readLive) };\nexport default () => "<h1>home</h1>";`,
      "server/index.ts": `export { readLive } from "./live.ts";`,
      "server/live.ts": `import { $fetch, defineHandler } from "hamur/server";\nexport const readLive = defineHandler({ method: "GET", handler: async () => $fetch("/live", { headers: { accept: "text/html" }, responseType: "text" }) });`,
      "app/pages/live.ts": `export default () => "<h1>live</h1>";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/": { prerender: true } }, server: { tracing: { sample: 1, otlp: false } } }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const html = await Bun.file(join(app.root, ".output/public/index.html")).text()
  expect(html).toContain("live")
  expect(html).not.toContain("traceparent")
})

test("withSpan makes a child of the request span through the event or the async context, and records a throw", async () => {
  const { request, one } = traced({
    serverRoutes: rawRoutes([
      serverRoute("work", "/api/work", async (event) => {
        await withSpan("by event", (span) => span.setAttribute("n", 1), { event, attributes: { a: "b" } })
        await withSpan("by context", (span) => span.addEvent("step"), { kind: "client" })
        await withSpan("fails", () => Promise.reject(new Error("nope"))).catch(() => {})
        return "ok"
      }),
    ]),
  })
  await request("/api/work")
  const root = one("GET /api/work")
  expect(one("by event")).toMatchObject({ parentSpanId: root.spanId, kind: "internal", attributes: { a: "b", n: 1 } })
  expect(one("by context")).toMatchObject({ parentSpanId: root.spanId, kind: "client", events: [{ name: "step" }] })
  expect(one("fails").status).toEqual({ code: "error", message: "nope" })
})

test("an exporter runs outside the request: its withSpan makes no child and its $fetch sends no traceparent", async () => {
  const seen: Array<string | null> = []
  const upstream = Bun.serve({
    port: 0,
    fetch: (request) => (seen.push(request.headers.get("traceparent")), new Response("ok")),
  })
  let exports = 0
  const reporting = {
    name: "reporting",
    load: async () => ({
      default: (server: HamurServer) =>
        void server.addSpanExporter({
          export: async () => {
            if (exports++) return
            await withSpan("in export", () => {})
            await $fetch(`http://127.0.0.1:${upstream.port}/collect`)
          },
        }),
    }),
  }
  try {
    const { request, spans, one } = traced(
      {
        serverRoot: rootPlugins([reporting as never]),
        serverRoutes: rawRoutes([
          serverRoute("many", "/api/many", async () => {
            for (let i = 0; i < 512; i++) await withSpan(`step ${i}`, () => {})
            return "ok"
          }),
        ]),
      },
      { sample: 1, propagate: true },
    )
    await request("/api/many")
    one("GET /api/many")
    expect(exports).toBeGreaterThan(0)
    expect(seen).toEqual([null])
    expect(spans.filter((span) => span.name === "in export" || span.name === "GET")).toEqual([])
  } finally {
    upstream.stop(true)
  }
})

test("close() flushes the log sinks while a slow export is still running, and once more after it", async () => {
  const flushes: string[] = []
  let release!: () => void
  const slow = {
    name: "slow",
    load: async () => ({
      default: (server: HamurServer) => {
        server.addLogSink({ write: () => {}, flush: async () => void flushes.push("log") })
        server.addSpanExporter({
          export: () => new Promise<void>((resolve) => (release = () => (flushes.push("export"), resolve()))),
        })
      },
    }),
  }
  const { handler } = traced({
    serverRoot: rootPlugins([slow as never]),
    serverRoutes: rawRoutes([serverRoute("one", "/api/one", () => "ok")]),
  })
  await (await handler.fetch(new Request("http://localhost/api/one"))).text()
  const closed = handler.close()
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(flushes).toEqual(["log"])
  release()
  await closed
  expect(flushes).toEqual(["log", "export", "log"])
})

test("event.log and the error context carry the trace and span ids of a sampled request", async () => {
  const contexts: Array<{ traceId?: string; spanId?: string }> = []
  const quiet = spyOn(console, "error").mockImplementation(() => {})
  restore.push(quiet)
  const records: LogRecord[] = []
  const sink = {
    name: "sink",
    load: async () => ({
      default: (server: HamurServer) => void server.addLogSink({ write: (record) => void records.push(record) }),
    }),
  }
  const { handler, request, one } = traced({
    server: { logFormat: false },
    serverRoot: rootPlugins([sink as never]),
    serverRoutes: rawRoutes([
      serverRoute("boom", "/api/boom", (event) => {
        event.log.info("working")
        throw new Error("boom")
      }),
    ]),
  })
  handler.hooks.hook(
    "error",
    (_error, _event, context) => void contexts.push({ traceId: context.traceId, spanId: context.spanId }),
  )
  await request("/api/boom", { headers: { accept: "application/json" } })
  const root = one("GET /api/boom")
  expect(contexts).toEqual([{ traceId: root.traceId, spanId: root.spanId }])
  expect(records.find((record) => record.msg === "working")?.bindings).toEqual({
    reqId: expect.any(String),
    traceId: root.traceId,
    spanId: root.spanId,
  })
})

test("NOOP_SPAN is frozen and does nothing", () => {
  expect(Object.isFrozen(NOOP_SPAN)).toBe(true)
  expect(NOOP_SPAN.sampled).toBe(false)
  NOOP_SPAN.setAttribute("a", 1)
  NOOP_SPAN.end()
})

test("an ended span keeps its own copies of event attributes and of array values", () => {
  const ended: ReadonlySpan[] = []
  const processor = {
    onEnd: (span: ReadonlySpan) => void ended.push(span),
    flush: async () => {},
    close: async () => {},
    addExporter: () => () => {},
  }
  const list = ["a"]
  const event = { ids: list, kept: 1 }
  const span = new RecordingSpan(processor, TRACE, undefined, "work", "internal", { first: list })
  span.setAttribute("one", list)
  span.setAttributes({ all: list })
  span.addEvent("sent", event)
  span.end()
  list.push("b")
  event.kept = 2
  expect(ended[0]!.attributes).toEqual({ first: ["a"], one: ["a"], all: ["a"] })
  expect(ended[0]!.events[0]!.attributes).toEqual({ ids: ["a"], kept: 1 })
})
