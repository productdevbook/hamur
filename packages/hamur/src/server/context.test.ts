import { expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { Loader } from "../app/loader.ts"
import type { LazyRoute } from "../app/routes.ts"
import { defineHandler } from "../runtime/function.ts"
import { createAppHandler, type AppHandlerOptions } from "../runtime/handler.ts"
import { markPrerender } from "../shared/prerender.ts"
import { DiagnosticError, diagnostic } from "../shared/diagnostic-link.ts"
import { stringify } from "../shared/serialize.ts"
import { defineCachedFunction, cachedHandler } from "./cache.ts"
import { useEvent, type RequestStore } from "./context.ts"
import { deleteCookie, getCookie, setCookie } from "./cookie.ts"
import { createEvent, type HamurEvent } from "./event.ts"
import { $fetch } from "./fetch.ts"
import { eventHandler } from "./handler.ts"
import { definePlugin } from "./plugin.ts"
import { rawRoutes, rootPlugins } from "../../../../tests/utils/route.ts"

const OUTSIDE = diagnostic("HAMUR_E2427", "useEvent() was called outside a request")
const OFF = diagnostic(
  "HAMUR_E2428",
  "useEvent() needs the request context; set server.asyncContext: true in hamur.config.ts",
)
const MISSING = diagnostic(
  "HAMUR_E2429",
  "useEvent() needs AsyncLocalStorage, which this runtime does not provide; on cloudflare add the nodejs_compat compatibility flag",
)

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, Math.floor(Math.random() * 4)))
const encoder = new TextEncoder()

async function readWhere(): Promise<string> {
  await pause()
  const { url } = useEvent()
  return `${url.pathname}${url.search}`
}

/** The helper of the acceptance: two awaits deep from its caller. */
async function where(): Promise<string> {
  await pause()
  return await readWhere()
}

const thrown = (fn: () => unknown) => {
  try {
    fn()
  } catch (error) {
    return (error as Error).message
  }
  return "no error"
}

const shared = (load: Loader<unknown>) => ({ loader: async () => ({ load }), sharedLoader: async () => ({ load }) })
const route = (name: string, path: string, run: (event: HamurEvent) => unknown) => ({
  name,
  path,
  handler: async () => ({ default: eventHandler(run) }),
})
const context = () => new AsyncLocalStorage<RequestStore>()
const base = {
  routes: [] as LazyRoute[],
  adapter: { render: async () => ({ body: "<p>page</p>" }) },
  rootId: "r",
  asyncContext: context,
} satisfies Partial<AppHandlerOptions>

test("100 concurrent requests each see their own event two awaits deep, across timers, waitUntil, a stream still writing, loads and server functions", async () => {
  const pairs: Array<[string, string]> = []
  const note = async (event: HamurEvent) => void pairs.push([`${event.url.pathname}${event.url.search}`, await where()])
  const inProcess = defineHandler({ handler: async () => where() })
  const fn = defineHandler({ method: "GET", handler: async (_input: unknown, { event }) => (await note(event), "ok") })
  const posted = defineHandler({ handler: async (_input: unknown, { event }) => (await note(event), "posted") })
  const page: LazyRoute = {
    name: "who",
    path: "/who/:id",
    children: [],
    component: async () => ({ default: "who" }),
    ...shared(async ({ event }) => (await note(event), "loaded")),
  }
  const handler = createAppHandler({
    ...base,
    routes: [page],
    serverFunctions: new Map([
      ["fnwho", { name: "who.fn", label: "who.ts#fn", method: "GET" as const, load: async () => fn }],
      ["fnpost", { name: "who.post", label: "who.ts#posted", method: "POST" as const, load: async () => posted }],
    ]),
    serverRoutes: rawRoutes([
      route("api", "/api/who/:id", async (event) => {
        await note(event)
        const later = new Promise<void>((resolve) => setTimeout(() => void note(event).then(resolve), 5))
        event.waitUntil((async () => (await pause(), await note(event)))())
        pairs.push([event.url.pathname, await inProcess(undefined as never)])
        await later
        return { ok: true }
      }),
      route("stream", "/api/stream/:id", (event) => {
        const expected = `${event.url.pathname}${event.url.search}`
        const steps = (async function* () {
          for (let i = 0; i < 3; i++) yield await where()
        })()
        const started = new ReadableStream<Uint8Array>({
          async start(controller) {
            for (let i = 0; i < 3; i++) controller.enqueue(encoder.encode(`${(await where()) === expected}`))
            controller.close()
          },
        })
        const pulled = new ReadableStream<Uint8Array>({
          async pull(controller) {
            const step = await steps.next()
            if (step.done) controller.close()
            else controller.enqueue(encoder.encode(`${step.value === expected}`))
          },
        })
        return new Response(event.url.search === "?pull" ? pulled : started)
      }),
    ]),
  })
  const waits: Promise<unknown>[] = []
  const get = (path: string, init?: RequestInit) =>
    handler.fetch(new Request(`http://localhost${path}`, init), { waitUntil: (promise) => void waits.push(promise) })
  const post = (i: number) => ({ method: "POST", body: stringify(i), headers: { "content-type": "application/json" } })
  const runs = Array.from({ length: 100 }, async (_, i) => {
    const [api, data, action, call, started, pulled] = await Promise.all([
      get(`/api/who/${i}`),
      get(`/who/${i}`, { headers: { accept: "text/html" } }),
      get(`/_hamur/fn/fnpost`, post(i)),
      get(`/_hamur/fn/fnwho?input=${encodeURIComponent(stringify(i))}`),
      get(`/api/stream/${i}`),
      get(`/api/stream/${i}?pull`),
    ])
    expect([api.status, data.status, action.status, call.status]).toEqual([200, 200, 200, 200])
    expect(await started.text()).toBe("truetruetrue")
    expect(await pulled.text()).toBe("truetruetrue")
  })
  await Promise.all(runs)
  await Promise.all(waits)
  expect(pairs).toHaveLength(100 * 7)
  for (const [expected, seen] of pairs) expect(seen).toBe(expected)
})

test("outside a request useEvent() throws, in module code, a timer, a server plugin and after the request ended", async () => {
  const seen: string[] = []
  let leaked!: Promise<string>
  const handler = createAppHandler({
    ...base,
    serverRoot: rootPlugins([
      {
        name: "probe",
        load: async () => ({
          default: definePlugin(() => {
            seen.push(thrown(useEvent))
            leaked = new Promise((resolve) => setTimeout(() => resolve(thrown(useEvent)), 1))
          }),
        }),
      },
    ]),
    serverRoutes: rawRoutes([route("hello", "/api/hello", () => ({ path: useEvent().url.pathname }))]),
  })
  expect(thrown(useEvent)).toBe(OUTSIDE)
  const response = await handler.fetch(new Request("http://localhost/api/hello"))
  expect(await response.json()).toEqual({ path: "/api/hello" })
  expect(seen).toEqual([OUTSIDE])
  expect(await leaked).toBe(OUTSIDE)
  expect(thrown(useEvent)).toBe(OUTSIDE)
  expect(() => getCookie("sid")).toThrow(OUTSIDE)
})

test("server.asyncContext false throws the switch message with tracing off and still finds the event with tracing on", async () => {
  const off = createAppHandler({
    ...base,
    server: { asyncContext: false, logLevel: "silent" },
    serverRoutes: rawRoutes([route("probe", "/api/probe", () => ({ message: thrown(useEvent) }))]),
  })
  expect(await (await off.fetch(new Request("http://localhost/api/probe"))).json()).toEqual({ message: OFF })
  const traced = createAppHandler({
    ...base,
    server: { asyncContext: false, tracing: { otlp: false }, logLevel: "silent" },
    serverRoutes: rawRoutes([route("probe", "/api/probe", () => ({ message: thrown(() => useEvent().url.pathname) }))]),
  })
  expect(await (await traced.fetch(new Request("http://localhost/api/probe"))).json()).toEqual({ message: "no error" })
})

test("a handler whose preset gives no AsyncLocalStorage throws the nodejs_compat message", async () => {
  const handler = createAppHandler({
    ...base,
    asyncContext: undefined,
    server: { logLevel: "silent" },
    serverRoutes: rawRoutes([route("probe", "/api/probe", () => ({ message: thrown(useEvent) }))]),
  })
  expect(await (await handler.fetch(new Request("http://localhost/api/probe"))).json()).toEqual({ message: MISSING })
})

test("a cached handler and a route-rule cache run on the cache fork, so a header left out of varies is not seen", async () => {
  const seen: unknown[] = []
  const look = () => {
    const event = useEvent()
    return { path: event.url.pathname, cookie: getCookie("sid") ?? null, user: event.request.headers.get("x-user") }
  }
  const handler = createAppHandler({
    ...base,
    routeRules: { "/api/rule": { cache: { maxAge: 60 } } },
    serverRoutes: rawRoutes([
      {
        name: "anon",
        path: "/api/anon",
        handler: async () => ({ default: cachedHandler(() => (seen.push(look()), "anon"), { maxAge: 60 }) }),
      },
      {
        name: "mine",
        path: "/api/mine",
        handler: async () => ({
          default: cachedHandler(() => (seen.push(look()), "mine"), { maxAge: 60, varies: ["cookie"] }),
        }),
      },
      route("rule", "/api/rule", () => (seen.push(look()), "rule")),
    ]),
  })
  const headers = { "x-user": "alice" }
  await handler.fetch(new Request("http://localhost/api/anon", { headers: { ...headers, cookie: "sid=alice" } }))
  await handler.fetch(new Request("http://localhost/api/mine", { headers: { cookie: "sid=alice" } }))
  await handler.fetch(new Request("http://localhost/api/rule", { headers }))
  expect(seen).toEqual([
    { path: "/api/anon", cookie: null, user: null },
    { path: "/api/mine", cookie: "alice", user: null },
    { path: "/api/rule", cookie: null, user: null },
  ])
})

test("a defineCachedFunction getter runs on a fork with no request headers; a cached GET server function on a fork with an empty context", async () => {
  const seen: unknown[] = []
  const cached = defineCachedFunction(
    async (key: string) => {
      const event = useEvent()
      seen.push({ key, path: event.url.pathname, cookie: getCookie("sid") ?? null, user: event.context.user ?? null })
      return key
    },
    { maxAge: 60, base: "c319" },
  )
  const fn = defineHandler({
    method: "GET",
    cache: { maxAge: 60 },
    handler: (_input: unknown, { event }) => {
      seen.push({ same: useEvent() === event, context: { ...useEvent().context }, cookie: getCookie("sid") ?? null })
      return "fn"
    },
  })
  const handler = createAppHandler({
    ...base,
    serverMiddleware: [
      {
        name: "user",
        handler: async () => ({ default: eventHandler((event) => void (event.context.user = "alice")) }),
      },
    ],
    serverFunctions: new Map([
      ["c319fn", { name: "c.fn", label: "c.ts#fn", method: "GET" as const, load: async () => fn }],
    ]),
    serverRoutes: rawRoutes([route("memo", "/api/memo", async () => cached(`k${Math.random()}`))]),
  })
  await handler.fetch(new Request("http://localhost/api/memo", { headers: { cookie: "sid=alice" } }))
  await handler.fetch(new Request("http://localhost/_hamur/fn/c319fn", { headers: { cookie: "sid=alice" } }))
  expect(seen).toEqual([
    { key: expect.any(String), path: "/api/memo", cookie: null, user: null },
    { same: true, context: {}, cookie: null },
  ])
})

test("getCookie, setCookie and deleteCookie without the event use the request's", async () => {
  const handler = createAppHandler({
    ...base,
    serverRoutes: rawRoutes([
      route("cookies", "/api/cookies", async () => {
        await pause()
        setCookie("b", "2", { httpOnly: true })
        deleteCookie("c")
        return { a: getCookie("a") ?? null }
      }),
    ]),
  })
  const response = await handler.fetch(new Request("http://localhost/api/cookies", { headers: { cookie: "a=1; c=3" } }))
  expect(await response.json()).toEqual({ a: "1" })
  expect(response.headers.getSetCookie()).toEqual([
    "b=2; Path=/; HttpOnly",
    "c=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/",
  ])
  const event = createEvent(new Request("http://localhost/", { headers: { cookie: "a=9" } }))
  expect(getCookie(event, "a")).toBe("9")
})

test("an in-process $fetch sees the inner event, and the caller sees its own again after it", async () => {
  const handler = createAppHandler({
    ...base,
    serverRoutes: rawRoutes([
      route("inner", "/api/inner", async () => ({ inner: await where() })),
      route("outer", "/api/outer", async () => {
        const inner = await $fetch<{ inner: string }>("/api/inner")
        return { ...inner, outer: await where() }
      }),
    ]),
  })
  const answers = await Promise.all(
    Array.from({ length: 20 }, () =>
      handler.fetch(new Request("http://localhost/api/outer")).then((response) => response.json()),
    ),
  )
  for (const answer of answers) expect(answer).toEqual({ inner: "/api/inner", outer: "/api/outer" })
})

test("a prerender request gets its own event, and a server function called on the server outside a request throws the no-request message", async () => {
  const seen: string[] = []
  const page: LazyRoute = {
    name: "p",
    path: "/p/:id",
    children: [],
    component: async () => ({ default: "p" }),
    ...shared(async () => (seen.push(await where()), 1)),
  }
  const handler = createAppHandler({ ...base, routes: [page] })
  await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      handler.fetch(markPrerender(new Request(`http://localhost/p/${i}`, { headers: { accept: "text/html" } }))),
    ),
  )
  expect(seen.sort()).toEqual(Array.from({ length: 10 }, (_, i) => `/p/${i}`).sort())
  const fn = defineHandler({ handler: () => "x" })
  expect(
    await (fn as unknown as (input: unknown) => Promise<unknown>)(1).catch((caught: Error) => [
      caught.constructor,
      caught.message,
    ]),
  ).toEqual([
    DiagnosticError,
    diagnostic("HAMUR_E2097", "A server function called on the server outside a request; pass { event }"),
  ])
})

test("a cached function's useEvent().context is empty for every caller, so one visitor's user never reaches another", async () => {
  const card = defineCachedFunction(async () => ({ ...useEvent().context }), { maxAge: 60, base: "c319card" })
  const handler = createAppHandler({
    ...base,
    serverMiddleware: [
      {
        name: "auth",
        handler: async () => ({
          default: eventHandler((event) => void (event.context.user = event.request.headers.get("cookie"))),
        }),
      },
    ],
    serverRoutes: rawRoutes([
      route("card", "/api/card", async (event) => ({ cached: await card(), own: event.context.user })),
    ]),
  })
  const answers = []
  for (const user of ["alice", "bob"])
    answers.push(
      await (await handler.fetch(new Request("http://localhost/api/card", { headers: { cookie: user } }))).json(),
    )
  expect(answers).toEqual([
    { cached: {}, own: "alice" },
    { cached: {}, own: "bob" },
  ])
})

test("handlers share one request context; A still finds its event after B (on) and C (off) are made", async () => {
  const probe = () => ({ message: thrown(() => useEvent().url.pathname) })
  const make = (asyncContext: boolean) =>
    createAppHandler({
      ...base,
      server: { asyncContext, logLevel: "silent" },
      serverRoutes: rawRoutes([route("p", "/api/p", probe)]),
    })
  const ask = async (handler: ReturnType<typeof make>) =>
    (await handler.fetch(new Request("http://localhost/api/p"))).json()
  const a = make(true)
  expect(await ask(a)).toEqual({ message: "no error" })
  const b = make(true)
  const c = make(false)
  expect([await ask(a), await ask(b), await ask(c)]).toEqual([
    { message: "no error" },
    { message: "no error" },
    { message: OFF },
  ])
})
