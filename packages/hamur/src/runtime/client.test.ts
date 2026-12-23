import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import type { AdapterClientEntry, Payload } from "../adapter/types.ts"
import { dropCachedData, setBuildId, setPrerenderedData } from "../app/data.ts"
import { emptyClientPaths } from "../app/client-paths.ts"
import { runtimeConfigOf, type AppContext, type ClientRuntimeConfig } from "../app/app.ts"
import type { AppPluginRecord } from "../app/plugin.ts"
import type { LazyRoute } from "../app/routes.ts"
import type { Head } from "../app/head.ts"
import { ReducedValue, setAmbientPayloadTypes, setTransport, stringify } from "../shared/serialize.ts"
import { definePayloadReviver } from "../app/payload.ts"
import { useHydration } from "../app/hydration.ts"
import type { Navigator } from "../app/navigator/index.ts"
import { navigateTo, redirect, refreshData, setNavigateTarget } from "../app/redirect.ts"
import { read, type Reads } from "../app/read.ts"
import { setFunctionPage } from "../app/function-page.ts"
import { addRouteMiddleware, defineRouteMiddleware, type Middleware } from "../app/middleware.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import * as loadersFeature from "../app/navigator/loaders.ts"
import * as loadsFeature from "../app/navigator/loads.ts"
import * as readsFeature from "../app/navigator/reads.ts"
import { idle, installHead } from "../app/navigator/test-helpers.ts"
import { holdClicks, loadAppModules, start as startClient } from "./client.ts"
import { installPreload } from "./preload.ts"
import { RELOAD_KEY, type ChunkErrorInfo } from "../app/chunk.ts"
import { createError } from "../app/error.ts"
import { settledOf } from "../shared/deferred.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { appGlobal } from "../shared/app-id.ts"

const start = (options: Parameters<typeof startClient>[0]) =>
  startClient({ ...options, features: { loaders: loadersFeature, loads: loadsFeature, ...options.features } })

const jsonResponse = (value: unknown, init: ResponseInit = {}) =>
  new Response(stringify(value), { ...init, headers: { "content-type": "application/json" } })

const KEYS = [
  "location",
  "history",
  "document",
  "addEventListener",
  "removeEventListener",
  "fetch",
  "sessionStorage",
] as const
const saved = new Map<string, PropertyDescriptor | undefined>()

let requests: string[] = []
let reloads = 0
let session = new Map<string, string>()

function install(payload: object | string, hasChildren = true, modules?: object): void {
  requests = []
  reloads = 0
  session = new Map()
  const history = {
    state: null as unknown,
    scrollRestoration: "auto",
    replaceState(state: unknown) {
      history.state = state
    },
    pushState() {},
  }
  const fakes: Record<string, unknown> = {
    location: {
      href: "http://localhost/",
      origin: "http://localhost",
      replace() {},
      assign() {},
      reload: () => void reloads++,
    },
    history,
    document: {
      getElementById: (id: string) =>
        id === "__hamur_payload"
          ? { textContent: typeof payload === "string" ? payload : stringify(payload, "payload") }
          : id === "__hamur_modules"
            ? modules
              ? { textContent: stringify(modules, "payload.modules") }
              : null
            : id === "__hamur_loader"
              ? null
              : { hasChildNodes: () => hasChildren, querySelectorAll: () => [] },
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
      body: {
        append() {},
        prepend() {},
        querySelectorAll: () => [],
        getAttribute: () => null,
        setAttribute() {},
        removeAttribute() {},
      },
      title: "",
      createElement: () => ({ setAttribute() {}, remove() {} }),
      head: { querySelectorAll: () => [], append() {} },
      documentElement: { getAttribute: () => null, setAttribute() {}, removeAttribute() {} },
    },
    addEventListener() {},
    removeEventListener() {},
    fetch: async (url: string) => {
      requests.push(url)
      return jsonResponse({ routes: { index: { at: new Date(5) } } })
    },
    sessionStorage: {
      getItem: (name: string) => session.get(name) ?? null,
      setItem: (name: string, value: string) => void session.set(name, value),
    },
  }
  for (const key of KEYS) {
    if (!saved.has(key)) saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  }
}

afterEach(() => {
  setFunctionPage(undefined)
  setNavigateTarget(undefined)
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete (globalThis as Record<string, unknown>)[key]
  }
  saved.clear()
})

const routes: LazyRoute[] = [{ name: "index", path: "/", children: [], component: async () => ({ default: "home" }) }]
const record = (name: string, plugin: (app: AppContext) => unknown): AppPluginRecord => ({
  name,
  load: async () => ({ default: plugin }),
})

beforeEach(() =>
  install({
    route: "index",
    data: {},
    state: { count: 2 },
    config: { public: { api: "/api", theme: "dark" } },
    serverRendered: true,
  }),
)

test("client plugins run in order on the app context before the route hydrates, with the app hooks around it", async () => {
  const calls: string[] = []
  let hydrated: AppContext | undefined
  await start({
    routes,
    rootId: "__hamur",
    plugins: [
      record("first", (app) => {
        calls.push(
          `first count=${app.state.get("count")} api=${app.config.public.api} theme=${app.config.public.theme}`,
        )
        for (const name of ["app:created", "app:mounted", "page:data", "page:start", "page:finish"] as const)
          app.hooks.hook(name, () => void calls.push(name))
        return { provide: { track: "tracker" } }
      }),
      record("second", (app) => void calls.push(`second track=${(app as AppContext & { track: string }).track}`)),
    ],
    adapter: {
      hydrate(ctx) {
        calls.push("hydrate")
        hydrated = ctx.app as AppContext
        expect(ctx.head).toBe(hydrated.head)
      },
      mount() {},
      update() {},
    },
  })
  expect(calls).toEqual([
    "first count=2 api=/api theme=dark",
    "second track=tracker",
    "app:created",
    "page:data",
    "page:start",
    "hydrate",
    "app:mounted",
    "page:finish",
  ])
  expect((hydrated as (AppContext & { track: string }) | undefined)?.track).toBe("tracker")
  expect(typeof hydrated?.error?.show).toBe("function")
})

test.each([
  ["the reads of the document by route and name", { index: { post: { title: "Home" } } }],
  ["an empty object where the page has none", undefined],
])("the first page:data gives %s, without what useAsyncData read", async (_, reads) => {
  install({
    route: "index",
    data: { $async: { list: { data: [1] } } },
    ...(reads ? { reads } : {}),
    state: {},
    config: { public: {} },
    serverRendered: true,
  })
  const seen: unknown[] = []
  await start({
    routes,
    rootId: "__hamur",
    plugins: [
      record(
        "watcher",
        (app) => void app.hooks.hook("page:data", ({ route, data }) => void seen.push([route.name, data])),
      ),
    ],
    adapter: { hydrate() {}, mount() {}, update() {} },
  })
  expect(seen).toEqual([["index", reads ?? {}]])
})

test("start settles the deferred values queued before the entry ran, marks them before hydrate, and settles each later one as its script runs", async () => {
  const resolveQueue = globalThis as { __hamur_resolve?: Array<[number, 0 | 1, string]> }
  resolveQueue.__hamur_resolve = [
    [0, 0, stringify(new Date(5))],
    [2, 1, stringify(createError({ status: 404, message: "gone" }))],
    [9, 0, "1"],
  ]
  const index = { queued: ["$Q", 0], later: ["$Q", 1], failed: ["$Q", 2], done: ["$Q", 3, 0, ["$S", 1, 2]] }
  install(
    JSON.stringify({
      route: "index",
      data: {},
      reads: { index },
      state: {},
      config: { public: {} },
      serverRendered: true,
    }),
  )
  let seen: Record<string, Promise<unknown>> = {}
  const atHydrate: Record<string, string | undefined> = {}
  try {
    await start({
      routes,
      rootId: "__hamur",
      adapter: {
        hydrate(ctx) {
          seen = (ctx.payload.reads as Record<string, Record<string, Promise<unknown>>>).index!
          for (const [key, promise] of Object.entries(seen)) atHydrate[key] = settledOf(promise)?.status
        },
        mount() {},
        update() {},
      },
    })
    expect(atHydrate).toEqual({ queued: "fulfilled", later: undefined, failed: "rejected", done: "fulfilled" })
    expect(await seen.queued).toEqual(new Date(5))
    expect(settledOf(seen.done!)).toEqual({ status: "fulfilled", value: new Set([1, 2]) })
    const failed = (await seen.failed!.catch((error: unknown) => error)) as { status: number; message: string }
    expect([failed.status, failed.message]).toEqual([404, "gone"])
    expect(resolveQueue.__hamur_resolve!.length).toBe(0)
    resolveQueue.__hamur_resolve!.push([1, 0, '"late"'])
    expect(settledOf(seen.later!)).toEqual({ status: "fulfilled", value: "late" })
    expect(await seen.later).toBe("late")
  } finally {
    delete resolveQueue.__hamur_resolve
  }
})

test("the lazy reads a stored shell left pending are filled by their resolve scripts, whose ids go on from those of the data", async () => {
  const resolveQueue = globalThis as { __hamur_resolve?: Array<[number, 0 | 1, string]> }
  resolveQueue.__hamur_resolve = [[1, 0, '"queued"']]
  install(
    JSON.stringify({
      route: "index",
      data: { index: { slow: ["$Q", 0] } },
      reads: { index: { early: ["$Q", 1], later: ["$Q", 2], refused: ["$Q", 3] } },
      state: {},
      config: { public: {} },
      serverRendered: true,
    }),
  )
  let shown: Record<string, Promise<unknown>> = {}
  try {
    await start({
      routes,
      rootId: "__hamur",
      adapter: {
        hydrate(ctx) {
          shown = (ctx.payload.reads as Record<string, Record<string, Promise<unknown>>>).index!
          expect(settledOf(shown.early!)).toEqual({ status: "fulfilled", value: "queued" })
          expect(settledOf(shown.later!)).toBeUndefined()
        },
        mount() {},
        update() {},
      },
    })
    resolveQueue.__hamur_resolve!.push([3, 1, stringify(createError({ status: 401 }))])
    resolveQueue.__hamur_resolve!.push([2, 0, '"of this visitor"'])
    expect(await shown.later).toBe("of this visitor")
    await expect(shown.refused).rejects.toMatchObject({ status: 401 })
  } finally {
    delete resolveQueue.__hamur_resolve
  }
})

test("on a static site the deferred values a shell left pending are filled from the route's load run in the browser, by key", async () => {
  const shellPayload = JSON.stringify({
    route: "index",
    data: { index: { title: "Lamp", greeting: ["$Q", 0], plain: ["$Q", 1], missing: ["$Q", 2] } },
    state: {},
    config: { public: {} },
    serverRendered: true,
  })
  const loads: string[] = []
  const shellRoutes: LazyRoute[] = [
    {
      name: "index",
      path: "/",
      hasLoader: true,
      sharedLoader: async () => ({
        load: () => (loads.push("index"), { title: "Other", greeting: Promise.resolve("Hello guest"), plain: "as is" }),
      }),
      children: [],
      component: async () => ({ default: "home" }),
    },
  ]
  const run = async () => {
    let seen: Record<string, Promise<unknown>> = {}
    let title: unknown
    await start({
      routes: shellRoutes,
      rootId: "__hamur",
      adapter: {
        hydrate(ctx) {
          const data = (ctx.payload.data as Record<string, Record<string, unknown>>).index!
          title = data.title
          seen = data as Record<string, Promise<unknown>>
        },
        mount() {},
        update() {},
      },
    })
    return { seen, title }
  }

  install(shellPayload)
  setPrerenderedData(true)
  try {
    const { seen, title } = await run()
    expect(title).toBe("Lamp")
    expect(await seen.greeting).toBe("Hello guest")
    expect(await seen.plain).toBe("as is")
    const missing = (await seen.missing!.catch((error: unknown) => error)) as {
      name: string
      status: number
      message: string
    }
    expect([missing.name, missing.status, missing.message]).toEqual([
      "HamurError",
      500,
      "The load of index gave no deferred value missing for its shell",
    ])
    expect(loads).toEqual(["index"])
  } finally {
    setPrerenderedData(false)
  }

  install(shellPayload)
  loads.length = 0
  try {
    const { seen } = await run()
    await Bun.sleep(5)
    expect(loads).toEqual([])
    expect(settledOf(seen.greeting!)).toBeUndefined()
  } finally {
    delete (globalThis as { __hamur_resolve?: unknown }).__hamur_resolve
  }
})

test("a shell hole whose load throws in the browser settles as that error, a HamurError", async () => {
  const { promise, resolve } = Promise.withResolvers<{ greeting: Promise<unknown> }>()
  install(
    JSON.stringify({
      route: "index",
      data: { index: { greeting: ["$Q", 0] } },
      state: {},
      config: { public: {} },
      serverRendered: true,
    }),
  )
  setPrerenderedData(true)
  try {
    await start({
      routes: [
        {
          name: "index",
          path: "/",
          hasLoader: true,
          sharedLoader: async () => ({
            load: () => {
              throw createError({ status: 404, message: "No greeting" })
            },
          }),
          children: [],
          component: async () => ({ default: "home" }),
        },
      ],
      rootId: "__hamur",
      adapter: {
        hydrate: (ctx) => resolve((ctx.payload.data as Record<string, { greeting: Promise<unknown> }>).index!),
        mount() {},
        update() {},
      },
    })
  } finally {
    setPrerenderedData(false)
    delete (globalThis as { __hamur_resolve?: unknown }).__hamur_resolve
  }
  const failed = (await (await promise).greeting.catch((error: unknown) => error)) as {
    name: string
    status: number
    message: string
  }
  expect([failed.name, failed.status, failed.message]).toEqual(["HamurError", 404, "No greeting"])
})

test("component data of payload.data.$async is restored into app.asyncData before hydration", async () => {
  install({
    route: "index",
    data: { $async: { who: { data: "ada" } } },
    state: {},
    config: { public: {} },
    serverRendered: true,
  })
  let seen: unknown
  let calls = 0
  await start({
    routes,
    rootId: "__hamur",
    adapter: {
      hydrate(ctx) {
        seen = (ctx.app as AppContext).asyncData.fetch("who", () => (calls++, "other"))
      },
      mount() {},
      update() {},
    },
  })
  expect(seen).toMatchObject({ status: "success", data: "ada" })
  expect(calls).toBe(0)
})

test("a reviver a client plugin registers revives the payload's reads, state and $async before hydration", async () => {
  class Money {
    constructor(readonly cents: number) {}
  }
  const wire = (cents: number) => new ReducedValue("Money", { c: cents })
  install({
    route: "index",
    data: { $async: { cart: { data: wire(9) } } },
    reads: { index: { price: wire(5) } },
    state: { total: wire(7) },
    config: { public: {} },
    serverRendered: true,
  })
  let before: unknown
  let seen: { price?: unknown; total?: unknown; cart?: unknown } = {}
  try {
    await start({
      routes,
      rootId: "__hamur",
      plugins: [
        record("money", (app) => {
          before = app.state.get("total")
          definePayloadReviver(app, "Money", (data: { c: number }) => new Money(data.c))
        }),
      ],
      adapter: {
        hydrate(ctx) {
          const app = ctx.app as AppContext
          seen = {
            price: (ctx.payload.reads as { index: { price: unknown } }).index.price,
            total: app.state.get("total"),
            cart: app.asyncData.fetch("cart", () => undefined).data,
          }
        },
        mount() {},
        update() {},
      },
    })
  } finally {
    setAmbientPayloadTypes(undefined)
  }
  expect(before).toBeInstanceOf(ReducedValue)
  expect(seen.price).toBeInstanceOf(Money)
  expect(seen.total).toBeInstanceOf(Money)
  expect(seen.cart).toBeInstanceOf(Money)
})

test("each transport reviver runs once on the first payload; a plugin's placeholders are swapped in place, one instance per shared value", async () => {
  class Money {
    constructor(readonly c: number) {}
  }
  let runs = 0
  setTransport([
    [
      "app/transport.ts",
      {
        Money: {
          encode: (value) => value instanceof Money && { c: value.c },
          decode: (data: { c: number }) => (runs++, new Money(data.c)),
        },
      },
    ],
  ])
  const money = new ReducedValue("Money", { c: 1 })
  const tag = new ReducedValue("Tag", "x")
  install({
    route: "index",
    data: {},
    reads: { index: { price: money, tag, list: [tag] } },
    state: { total: money, tag, other: 1 },
    config: { public: {} },
    serverRendered: true,
  })
  let fromPlugin: unknown
  let seen: Record<string, unknown> = {}
  try {
    await start({
      routes,
      rootId: "__hamur",
      plugins: [
        record("tag", (app) => {
          fromPlugin = app.state.get("total")
          app.state.set("other", 2)
          definePayloadReviver(app, "Tag", (data: string) => ({ tag: data }))
        }),
      ],
      adapter: {
        hydrate(ctx) {
          const app = ctx.app as AppContext
          const index = (ctx.payload.reads as { index: Record<string, unknown> }).index
          seen = {
            price: index.price,
            tag: index.tag,
            listed: (index.list as unknown[])[0],
            total: app.state.get("total"),
            stateTag: app.state.get("tag"),
            other: app.state.get("other"),
          }
        },
        mount() {},
        update() {},
      },
    })
  } finally {
    setAmbientPayloadTypes(undefined)
    setTransport([])
  }
  expect(runs).toBe(1)
  expect(seen.price).toBeInstanceOf(Money)
  expect(seen.price).toBe(seen.total)
  expect(fromPlugin).toBe(seen.total)
  expect(seen.tag).toEqual({ tag: "x" })
  expect(seen.listed).toBe(seen.tag)
  expect(seen.stateTag).toBe(seen.tag)
  expect(seen.other).toBe(2)
})

test("on an SPA first load a redirect back to the current URL mounts the loop error instead of reloading", async () => {
  install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  const replaced: string[] = []
  ;(location as unknown as { replace: (to: string) => void }).replace = (to) => void replaced.push(to)
  const original = console.error
  console.error = () => {}
  const mounted: unknown[] = []
  try {
    await start({
      routes: [
        { ...routes[0]!, component: async () => ({ default: "home", meta: { middleware: [() => redirect("/")] } }) },
      ],
      rootId: "__hamur",
      errorPage: "E",
      adapter: { hydrate() {}, mount: (ctx) => void mounted.push(ctx.payload.error), update() {} },
    })
  } finally {
    console.error = original
  }
  expect(replaced).toEqual([])
  expect(mounted).toEqual([
    { url: "/", route: "index", status: 500, message: 'Redirect loop: "/" was reached twice in one navigation' },
  ])
})

test("on an SPA first load a middleware redirect to a named route replaces the URL under baseURL; an unknown name mounts a 500", async () => {
  const run = async (target: unknown) => {
    install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
    const replaced: string[] = []
    ;(location as unknown as { replace: (to: string) => void }).replace = (to) => void replaced.push(to)
    const mounted: unknown[] = []
    const original = console.error
    console.error = () => {}
    try {
      await start({
        routes: [
          {
            ...routes[0]!,
            component: async () => ({ default: "home", meta: { middleware: [() => redirect(target as never)] } }),
          },
          { name: "blog-slug", path: "/blog/:slug", children: [], component: async () => ({ default: "post" }) },
        ],
        baseURL: "/",
        rootId: "__hamur",
        errorPage: "E",
        adapter: { hydrate() {}, mount: (ctx) => void mounted.push(ctx.payload.error), update() {} },
      })
    } finally {
      console.error = original
    }
    return { replaced, mounted }
  }
  expect(await run({ name: "blog-slug", params: { slug: "x" } })).toEqual({ replaced: ["/blog/x"], mounted: [] })
  const unknown = await run({ name: "nope" })
  expect(unknown.replaced).toEqual([])
  expect(unknown.mounted).toHaveLength(1)
})

test("navigateTo in an app plugin replaces the document and ends the start, with no app:error; to the URL on screen or another origin it is an app error", async () => {
  const run = async (plugin: () => unknown) => {
    const replaced: string[] = []
    ;(location as unknown as { replace: (to: string) => void }).replace = (to) => void replaced.push(to)
    const errors: unknown[] = []
    const rendered: string[] = []
    const started = start({
      routes,
      rootId: "__hamur",
      plugins: [
        record(
          "errors",
          (app) =>
            void app.hooks.hook("app:error", (error, info) => {
              errors.push([info.source, error.message])
            }),
        ),
        record("moved", plugin),
      ],
      adapter: { hydrate: () => void rendered.push("hydrate"), mount() {}, update() {} },
    })
    const failure = await quietly(() =>
      started.then(
        () => undefined,
        (error: Error) => error.message,
      ),
    )
    return { replaced, errors, rendered, failure }
  }
  expect(await run(() => navigateTo("/login"))).toEqual({
    replaced: ["/login"],
    errors: [],
    rendered: [],
    failure: undefined,
  })
  const loop = 'Redirect loop: "/" was reached twice in one navigation'
  expect(await run(() => navigateTo("/"))).toEqual({
    replaced: [],
    errors: [["plugin", loop]],
    rendered: [],
    failure: loop,
  })
  const away = "Redirect to another origin needs redirect(to, { external: true })"
  expect(await run(() => navigateTo("https://other.example/" as string))).toEqual({
    replaced: [],
    errors: [["plugin", away]],
    rendered: [],
    failure: away,
  })
})

test("navigateTo in an app plugin of a page the start trigger started does not wait for that start", async () => {
  const replaced: string[] = []
  ;(location as unknown as { replace: (to: string) => void }).replace = (to) => void replaced.push(to)
  const globals = globalThis as Record<string, unknown>
  let started: Promise<void> | undefined
  globals[appGlobal("_start")] = () => started
  try {
    started = start({
      routes,
      rootId: "__hamur",
      plugins: [record("moved", async () => navigateTo("/login"))],
      adapter: { hydrate() {}, mount() {}, update() {} },
    })
    expect(await Promise.race([started.then(() => "ended"), Bun.sleep(500).then(() => "waiting")])).toBe("ended")
    expect(replaced).toEqual(["/login"])
  } finally {
    delete globals[appGlobal("_start")]
  }
})

test("on an SPA first load a middleware redirect to another origin mounts a 500 unless it is external", async () => {
  const run = async (external: boolean) => {
    install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
    const replaced: string[] = []
    ;(location as unknown as { replace: (to: string) => void }).replace = (to) => void replaced.push(to)
    const mounted: unknown[] = []
    const original = console.error
    console.error = () => {}
    try {
      await start({
        routes: [
          {
            ...routes[0]!,
            component: async () => ({
              default: "home",
              meta: { middleware: [() => redirect("https://evil.example/", { external })] },
            }),
          },
        ],
        rootId: "__hamur",
        errorPage: "E",
        adapter: { hydrate() {}, mount: (ctx) => void mounted.push(ctx.payload.error), update() {} },
      })
    } finally {
      console.error = original
    }
    return { replaced, mounted }
  }
  expect(await run(false)).toEqual({
    replaced: [],
    mounted: [
      {
        url: "/",
        route: "index",
        status: 500,
        message: "Redirect to another origin needs redirect(to, { external: true })",
      },
    ],
  })
  expect(await run(true)).toEqual({ replaced: ["https://evil.example/"], mounted: [] })
})

for (const [mode, serverRendered, hasChildren] of [
  ["hydrate", true, true],
  ["mount", false, false],
] as const) {
  test(`a throw from ${mode} calls app:error and shows the error page`, async () => {
    install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered }, hasChildren)
    const g = globalThis as { reportError?: (error: unknown) => void }
    const originalReport = g.reportError
    const reported: unknown[] = []
    g.reportError = (error) => void reported.push(error)
    const updated: unknown[] = []
    const hooked: string[] = []
    const broken = () => {
      throw new Error(`${mode} broke`)
    }
    try {
      await start({
        routes,
        rootId: "__hamur",
        errorPage: "E",
        plugins: [
          record("hook", (app) => void app.hooks.hook("app:error", (error) => void hooked.push(error.message))),
        ],
        adapter: {
          hydrate: broken,
          mount: broken,
          update: (ctx) => void updated.push([ctx.route.name, ctx.payload.error]),
        },
      })
    } finally {
      g.reportError = originalReport
    }
    expect(updated).toEqual([["error", { url: "/", route: "index", status: 500, message: `${mode} broke` }]])
    expect(hooked).toEqual([`${mode} broke`])
    expect((reported[0] as Error).message).toBe(`${mode} broke`)
  })
}

test("the element with id app.rootId reaches the adapter as ctx.root, and a missing one fails before plugins run", async () => {
  const element = { hasChildNodes: () => true, querySelectorAll: () => [] }
  const fake = document as unknown as { getElementById: (id: string) => unknown }
  const payloadElement = fake.getElementById("__hamur_payload")
  fake.getElementById = (id) => (id === "__hamur_payload" ? payloadElement : id === "app" ? element : null)
  let root: unknown
  await start({ routes, rootId: "app", adapter: { hydrate: (ctx) => void (root = ctx.root), mount() {}, update() {} } })
  expect(root).toBe(element)

  let ran = false
  const failed = start({
    routes,
    rootId: "main",
    plugins: [record("first", () => void (ran = true))],
    adapter: { hydrate() {}, mount() {}, update() {} },
  })
  await expect(failed).rejects.toThrow(
    diagnostic("HAMUR_E2116", "Hamur root element #main not found; check app.rootId"),
  )
  expect(ran).toBe(false)
})

function headDocument(tags: Array<{ tag: string; attrs: Record<string, string> }>) {
  const make = (tagName: string, initial: Record<string, string> = {}) => {
    const attrs = new Map(Object.entries(initial))
    return {
      tagName: tagName.toUpperCase(),
      textContent: "",
      attrs,
      getAttributeNames: () => [...attrs.keys()],
      getAttribute: (name: string) => attrs.get(name) ?? null,
      setAttribute: (name: string, value: string) => void attrs.set(name, value),
      removeAttribute: (name: string) => void attrs.delete(name),
      remove() {
        children.splice(children.indexOf(this), 1)
      },
    }
  }
  const children: Array<ReturnType<typeof make>> = tags.map(({ tag, attrs }) =>
    make(tag, { ...attrs, "data-hamur-head": "" }),
  )
  const head = Object.assign(make("head"), {
    append: (child: ReturnType<typeof make>) => void children.push(child),
    querySelectorAll: () => children.filter((child) => child.attrs.has("data-hamur-head")),
  })
  return {
    children,
    title: "About · My app",
    head,
    documentElement: make("html"),
    body: Object.assign(make("body"), { prepend() {}, querySelectorAll: () => [] }),
    createElement: make,
  }
}

test("config app.head stays in the client head manager: title template and server tags survive the first apply", async () => {
  const doc = headDocument([
    { tag: "meta", attrs: { charset: "utf-8" } },
    { tag: "meta", attrs: { name: "description", content: "site" } },
  ])
  const base = document as unknown as Record<string, unknown>
  Object.assign(doc, {
    getElementById: base.getElementById,
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {},
  })
  Object.defineProperty(globalThis, "document", { value: doc, configurable: true, writable: true })
  await start({
    routes,
    rootId: "__hamur",
    head: { titleTemplate: "%s · My app", meta: [{ charset: "utf-8" }, { name: "description", content: "site" }] },
    adapter: {
      hydrate(ctx) {
        const head = ctx.head as Head
        head.push({ title: "About" })
        head.apply()
      },
      mount() {},
      update() {},
    },
  })
  expect(doc.title).toBe("About · My app")
  expect(doc.children.map((child) => child.attrs.get("name") ?? child.attrs.get("charset"))).toEqual([
    "utf-8",
    "description",
  ])
})

test("on an SPA first load a middleware returning false mounts the error page with 404", async () => {
  install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  const original = console.error
  console.error = () => {}
  const mounted: unknown[] = []
  try {
    await start({
      routes: [{ ...routes[0]!, component: async () => ({ default: "home", meta: { middleware: [() => false] } }) }],
      rootId: "__hamur",
      errorPage: "E",
      adapter: { hydrate() {}, mount: (ctx) => void mounted.push(ctx.payload.error), update() {} },
    })
  } finally {
    console.error = original
  }
  expect(mounted).toEqual([{ url: "/", route: "index", status: 404, message: "Page Not Found: /" }])
})

test("useRuntimeConfig() on the client is { public, app } with the base URL and assets directory the entry passes", async () => {
  let config: ClientRuntimeConfig | undefined
  await start({
    routes,
    rootId: "__hamur",
    buildAssetsDir: "assets",
    adapter: {
      hydrate(ctx) {
        config = runtimeConfigOf(ctx.app as AppContext)
      },
      mount() {},
      update() {},
    },
  })
  expect(config).toEqual({
    public: { api: "/api", theme: "dark" },
    app: { baseURL: "/", buildAssetsDir: "/assets/" },
  })
})

const chunkError = () => new TypeError("Failed to fetch dynamically imported module: http://localhost/_hamur/index.js")

function flaky<T>(value: T, failures: number) {
  const loader = Object.assign(
    async () => {
      if (loader.calls++ < failures) throw chunkError()
      return value
    },
    { calls: 0 },
  )
  return loader
}

const seedStamp = () => session.set(RELOAD_KEY, JSON.stringify({ url: "http://localhost/", at: Date.now() }))

async function quietly<T>(run: () => Promise<T>): Promise<T> {
  const original = console.error
  console.error = () => {}
  try {
    return await run()
  } finally {
    console.error = original
  }
}

function chunkStart(component: () => Promise<{ default: unknown }>, errorPage?: unknown) {
  const infos: ChunkErrorInfo[] = []
  const rendered: string[] = []
  const run = start({
    routes: [{ ...routes[0]!, component }],
    rootId: "__hamur",
    errorPage,
    plugins: [record("chunk", (app) => void app.hooks.hook("app:chunkError", (info) => void infos.push(info)))],
    adapter: {
      hydrate: () => void rendered.push("hydrate"),
      mount: (ctx) => void rendered.push(`mount ${JSON.stringify(ctx.payload.error ?? null)}`),
      update() {},
    },
  })
  return { run, infos, rendered }
}

test("a first-route chunk that fails twice calls app:chunkError with stage startup and reloads", async () => {
  const component = flaky({ default: "home" }, 2)
  const { run, infos, rendered } = chunkStart(component)
  await run
  expect(component.calls).toBe(2)
  expect(infos.map(({ stage, reload, url }) => ({ stage, reload, url }))).toEqual([
    { stage: "startup", reload: true, url: "http://localhost/" },
  ])
  expect(reloads).toBe(1)
  expect(rendered).toEqual([])
  expect(JSON.parse(session.get(RELOAD_KEY)!)).toMatchObject({ url: "http://localhost/" })
})

function startMoved(type: string, path: string) {
  install({
    route: "index",
    data: {},
    state: {},
    config: { public: {} },
    serverRendered: true,
    path,
  })
  const entries = spyOn(performance, "getEntriesByType").mockImplementation(
    () => [{ type }] as unknown as PerformanceEntryList,
  )
  let hydrations = 0
  const run = () =>
    start({
      routes,
      rootId: "__hamur",
      adapter: { hydrate: () => void hydrations++, mount() {}, update() {} },
    })
  return { run, hydrations: () => hydrations, [Symbol.dispose]: () => entries.mockRestore() }
}

test("a document reloaded for /b and gone back to / before the app started reloads once, then the app starts", async () => {
  using moved = startMoved("reload", "/b?")
  await moved.run()
  expect([reloads, moved.hydrations()]).toEqual([1, 0])
  await moved.run()
  expect([reloads, moved.hydrations()]).toEqual([1, 1])
})

test("a location that differs from the payload's path reloads nothing after a navigation of the document", async () => {
  using moved = startMoved("navigate", "/b?")
  await moved.run()
  expect([reloads, moved.hydrations()]).toEqual([0, 1])
})

test("a first-route chunk that fails once hydrates", async () => {
  const { run, infos, rendered } = chunkStart(flaky({ default: "home" }, 1))
  await run
  expect(infos).toEqual([])
  expect(reloads).toBe(0)
  expect(rendered).toEqual(["hydrate"])
})

test("with the stamp seeded a hydrating start rejects and does not reload", async () => {
  seedStamp()
  const { run, infos, rendered } = chunkStart(flaky({ default: "home" }, 2), "E")
  await expect(run).rejects.toThrow("Failed to fetch dynamically imported module")
  expect(infos.map(({ reload }) => reload)).toEqual([false])
  expect(reloads).toBe(0)
  expect(rendered).toEqual([])
})

test("with the stamp seeded a start that does not hydrate mounts the error page with 503", async () => {
  install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  seedStamp()
  const { run, rendered } = chunkStart(flaky({ default: "home" }, 2), "E")
  await quietly(() => run)
  expect(reloads).toBe(0)
  expect(rendered).toEqual([
    `mount ${JSON.stringify({ status: 503, message: "A part of the app failed to load. Reload the page to try again.", url: "/", route: "index" })}`,
  ])
})

test("loadAppModules returns the modules, retries a chunk error once, reloads after two, and stops on the stamp", async () => {
  expect(await loadAppModules(async () => "modules")).toBe("modules")
  const once = flaky("modules", 1)
  expect(await loadAppModules(once)).toBe("modules")
  expect(once.calls).toBe(2)
  expect(reloads).toBe(0)
  const twice = flaky("modules", 2)
  expect(await quietly(() => loadAppModules(twice))).toBeUndefined()
  expect(twice.calls).toBe(2)
  expect(reloads).toBe(1)
  expect(await quietly(() => loadAppModules(flaky("modules", 2)))).toBeUndefined()
  expect(reloads).toBe(1)
})

const nested: LazyRoute[] = [
  {
    name: "layout",
    path: "/",
    hasLoader: true,
    component: async () => ({ default: "layout" }),
    children: [
      { name: "index", path: "/", hasLoader: true, children: [], component: async () => ({ default: "home" }) },
    ],
  },
]

const withFetch = async (fetcher: (url: string) => Promise<Response>, run: () => Promise<void>) => {
  const saved = globalThis.fetch
  ;(globalThis as { fetch: unknown }).fetch = fetcher
  try {
    await run()
  } finally {
    ;(globalThis as { fetch: unknown }).fetch = saved
  }
}

test("set receives payload.hydration[key] while the plugin runs, before hydrate, with a plugin's custom type revived", async () => {
  class Money {
    constructor(readonly cents: number) {}
  }
  install({
    route: "index",
    data: {},
    state: { theme: "state" },
    hydration: { theme: { dark: true }, price: new ReducedValue("Money", { c: 5 }) },
    config: { public: {} },
    serverRendered: true,
  })
  const calls: string[] = []
  let price: unknown
  try {
    await start({
      routes,
      rootId: "__hamur",
      plugins: [
        record("hydration", (app) => {
          definePayloadReviver(app, "Money", (data: { c: number }) => new Money(data.c))
          useHydration(
            app,
            "theme",
            () => "x",
            (value) => void calls.push(`set theme ${JSON.stringify(value)}`),
          )
          useHydration(
            app,
            "price",
            () => "x",
            (value) => ((price = value), void calls.push("set price")),
          )
          useHydration(
            app,
            "absent",
            () => "x",
            () => void calls.push("set absent"),
          )
          expect(app.state.get("hydration")).toBeUndefined()
        }),
      ],
      adapter: { hydrate: () => void calls.push("hydrate"), mount() {}, update() {} },
    })
  } finally {
    setAmbientPayloadTypes(undefined)
  }
  expect(calls).toEqual(['set theme {"dark":true}', "set price", "hydrate"])
  expect(price).toBeInstanceOf(Money)
})

test("#__hamur_modules adds the late entries to payload.modules before the plugins run and never overwrites a key", async () => {
  install(
    {
      route: "index",
      data: {},
      state: {},
      modules: { i18n: { "d|en|{}": { "1": "early" } } },
      config: { public: {} },
      serverRendered: true,
    },
    true,
    { i18n: { "d|en|{}": { "1": "late copy", "2": "late" }, "n|en|{}": { "3": "three" } }, other: { at: new Date(4) } },
  )
  let seen: unknown
  await start({
    routes,
    rootId: "__hamur",
    plugins: [record("look", (app) => void (seen = structuredClone(app.modulePayload)))],
    adapter: { hydrate() {}, mount() {}, update() {} },
  })
  expect(seen).toEqual({
    i18n: { "d|en|{}": { "1": "early", "2": "late" }, "n|en|{}": { "3": "three" } },
    other: { at: new Date(4) },
  })
})

test("a payload without omitted fetches nothing before hydrate", async () => {
  install({ route: "index", data: { index: 1 }, state: {}, config: { public: {} }, serverRendered: true })
  await start({ routes: nested, rootId: "__hamur", adapter: { hydrate() {}, mount() {}, update() {} } })
  expect(requests).toEqual([])
})

test("a failed fetch of the omitted routes rejects the hydrating start without hydrating; a non-JSON answer reloads", async () => {
  install({
    route: "index",
    data: {},
    omitted: ["index"],
    state: {},
    config: { public: {} },
    serverRendered: true,
  })
  const hydrated: string[] = []
  const adapter = { hydrate: () => void hydrated.push("hydrate"), mount() {}, update() {} }
  setPrerenderedData(true)
  try {
    await withFetch(
      async () => jsonResponse({ error: new Error("down") }, { status: 500 }),
      async () => void (await expect(start({ routes: nested, rootId: "__hamur", adapter })).rejects.toThrow("down")),
    )
    await withFetch(
      async () => new Response("<html></html>", { headers: { "content-type": "text/html" } }),
      () => start({ routes: nested, rootId: "__hamur", adapter }),
    )
  } finally {
    setPrerenderedData(false)
  }
  expect(hydrated).toEqual([])
  expect(reloads).toBe(1)
})

test("a plugin's app:mounted hook that throws does not hold isReady() or the enter navigation", async () => {
  const original = console.error
  console.error = () => {}
  let navigator: Navigator | undefined
  const entered: string[] = []
  try {
    await start({
      routes,
      rootId: "__hamur",
      plugins: [
        record(
          "broken",
          (app) =>
            void app.hooks.hook("app:mounted", () => {
              throw new Error("plugin mounted")
            }),
        ),
      ],
      adapter: { hydrate() {}, mount() {}, update() {} },
      onNavigator: (made) => {
        navigator = made
        made.onAfterNavigate((navigation) => void entered.push(navigation.type))
      },
    })
  } finally {
    console.error = original
  }
  expect(await Promise.race([navigator!.isReady().then(() => "ready"), Bun.sleep(50).then(() => "pending")])).toBe(
    "ready",
  )
  expect(entered).toEqual(["enter"])
  navigator!.destroy()
})

test("on an SPA first load a route middleware's throw mounts the route boundary and runs page:error and app:error with source navigation", async () => {
  install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  const original = console.error
  console.error = () => {}
  const mounted: Array<{ ids: string[]; boundary: unknown }> = []
  const hooks: unknown[] = []
  const failing = () => {
    throw createError({ status: 403, message: "no" })
  }
  try {
    await start({
      routes: [
        {
          ...routes[0]!,
          component: async () => ({ default: "home", meta: { middleware: [failing] } }),
          error: async () => ({ default: "IndexError" }),
        },
      ],
      rootId: "__hamur",
      errorPage: "E",
      plugins: [
        record("hooks", (app) => {
          app.hooks!.hook(
            "page:error",
            (error) => void hooks.push(["page:error", (error as { status: number }).status]),
          )
          app.hooks!.hook(
            "app:error",
            (error, info) => void hooks.push(["app:error", (error as { status: number }).status, info?.source]),
          )
        }),
      ],
      adapter: {
        hydrate() {},
        mount: (ctx) =>
          void mounted.push({ ids: ctx.tree.components.map((entry) => entry.id), boundary: ctx.payload.boundary }),
        update() {},
      },
    })
  } finally {
    console.error = original
  }
  expect(mounted).toEqual([
    {
      ids: ["index:error"],
      boundary: { id: "index:error", error: { status: 403, message: "no", route: "index", url: "/" } },
    },
  ])
  expect(hooks).toEqual([
    ["app:error", 403, "navigation"],
    ["page:error", 403],
  ])
})

test("a URL no page matches hydrates the root not-found component the server rendered, and an SPA first load mounts it with 404", async () => {
  const shop: LazyRoute[] = [
    { name: "shop", path: "/shop", children: [], component: async () => ({ default: "Shop" }) },
  ]
  const notFound = async () => ({ default: "RootNotFound" })
  const error = { status: 404, statusText: "Not Found", message: "Not Found" }
  install({
    route: "error",
    data: {},
    state: {},
    config: { public: {} },
    serverRendered: true,
    status: 404,
    boundary: { id: ":not-found", error },
  })
  const hydrated: unknown[] = []
  await start({
    routes: shop,
    notFound,
    rootId: "__hamur",
    errorPage: "E",
    adapter: {
      hydrate: (ctx) =>
        void hydrated.push(
          ctx.tree.components.map((entry) => [
            entry.id,
            entry.caught,
            entry.component,
            (entry.props as { error?: unknown } | undefined)?.error,
          ]),
        ),
      mount() {},
      update() {},
    },
  })
  expect(hydrated).toEqual([[[":not-found", "not-found", "RootNotFound", error]]])

  install({ route: "error", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  const original = console.error
  console.error = () => {}
  const mounted: unknown[] = []
  try {
    await start({
      routes: shop,
      notFound,
      notFoundMode: "fuzzy",
      rootId: "__hamur",
      errorPage: "E",
      adapter: {
        hydrate() {},
        mount: (ctx) =>
          void mounted.push([
            ctx.tree.components.map((entry) => entry.id),
            ctx.payload.status,
            (ctx.payload.boundary as { id: string }).id,
          ]),
        update() {},
      },
    })
  } finally {
    console.error = original
  }
  expect(mounted).toEqual([[[":not-found"], 404, ":not-found"]])
})

test("the head of a document the server rendered as a 404 or a boundary carries no canonical or og:url, and a page's own entry keeps its own", async () => {
  const shop: LazyRoute[] = [
    { name: "shop", path: "/shop", children: [], component: async () => ({ default: "Shop" }) },
  ]
  const notFound = async () => ({ default: "RootNotFound" })
  const error = { status: 404, statusText: "Not Found", message: "Not Found" }
  const config = { public: {}, site: { url: "https://example.com" } }
  const heads: string[] = []
  const adapter = {
    hydrate: (ctx: { head?: unknown }) => {
      const head = ctx.head as Head
      head.push({ link: [{ rel: "canonical", href: "https://example.com/own" }] })
      heads.push(head.render().head.join(""))
    },
    mount() {},
    update() {},
  }
  install({
    route: "error",
    data: {},
    state: {},
    config,
    serverRendered: true,
    status: 404,
    boundary: { id: ":not-found", error },
  })
  await start({ routes: shop, notFound, rootId: "__hamur", errorPage: "E", adapter })
  install({ route: "shop", data: {}, state: {}, config, serverRendered: true })
  ;(location as unknown as { href: string }).href = "http://localhost/shop"
  await start({ routes: shop, notFound, rootId: "__hamur", errorPage: "E", adapter })
  expect(heads[0]).not.toContain("og:url")
  expect(heads[0]).toContain('href="https://example.com/own"')
  expect(heads[0]).toContain("og:type")
  expect(heads[1]).toContain("og:url")
  expect(heads[1]).toContain('href="https://example.com/own"')
})

test("under \"fuzzy\" start rebuilds the server's tree for a URL no page matches from the boundary id: the parent's own 404 in its place, or the outlet entry", async () => {
  const item: LazyRoute[] = [
    {
      name: "item",
      path: "/item/:id",
      component: async () => ({ default: "Item" }),
      notFound: async () => ({ default: "ItemNotFound" }),
      outletNotFound: async () => ({ default: "OutletNotFound" }),
      children: [{ name: "item-a", path: "/item/:id/a", children: [], component: async () => ({ default: "A" }) }],
    },
  ]
  const error = { status: 404, statusText: "Not Found", message: "Not Found" }
  const hydrated: unknown[] = []
  for (const id of ["item:not-found", "item:outlet-not-found"]) {
    install({
      route: "error",
      data: {},
      state: {},
      config: { public: {} },
      serverRendered: true,
      status: 404,
      boundary: { id, error },
    })
    ;(location as unknown as { href: string }).href = "http://localhost/item/999/zzz"
    await start({
      routes: item,
      notFoundMode: "fuzzy",
      rootId: "__hamur",
      errorPage: "E",
      adapter: {
        hydrate: (ctx) => void hydrated.push(ctx.tree.components.map((entry) => [entry.id, entry.component])),
        mount() {},
        update() {},
      },
    })
  }
  expect(hydrated).toEqual([
    [["item:not-found", "ItemNotFound"]],
    [
      ["item", "Item"],
      ["item:outlet-not-found", "OutletNotFound"],
    ],
  ])
})

test("a prerendered page whose only load is a slot's reads the slot's data from the payload file, on an SPA first load and for an omitted load on hydration", async () => {
  let ran = 0
  const slotted: LazyRoute[] = [
    {
      ...routes[0]!,
      slots: {
        side: {
          routes: [
            {
              name: "index@side",
              path: "/",
              hasLoader: true,
              sharedLoader: async () => ({ load: () => (ran++, "browser") }),
              children: [],
              component: async () => ({ default: "side" }),
            },
          ],
        },
      },
    },
  ]
  const seen: Array<{ data: unknown; outlet: unknown }> = []
  const look = (ctx: {
    payload: { data?: unknown }
    tree: { components: Array<{ outlets?: Record<string, { components: Array<{ id: string }> }> }> }
  }) =>
    void seen.push({
      data: ctx.payload.data,
      outlet: ctx.tree.components[0]!.outlets?.side?.components.map((entry) => entry.id),
    })
  const adapter = { hydrate: look, mount: look, update() {} }
  const fetched: string[] = []
  setPrerenderedData(true)
  try {
    const payloadFile = async (url: string) => (fetched.push(url), jsonResponse({ data: { "index@side": "file" } }))
    install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
    await withFetch(payloadFile, () => start({ routes: slotted, rootId: "__hamur", adapter }))
    install({
      route: "index",
      data: {},
      omitted: ["index@side"],
      state: {},
      config: { public: {} },
      serverRendered: true,
    })
    await withFetch(payloadFile, () => start({ routes: slotted, rootId: "__hamur", adapter }))
  } finally {
    setPrerenderedData(false)
  }
  expect(fetched).toHaveLength(2)
  expect(ran).toBe(0)
  expect(seen).toEqual([
    { data: { "index@side": "file" }, outlet: ["index@side"] },
    { data: { "index@side": "file" }, outlet: ["index@side"] },
  ])
})

test("a prerendered page whose only read is a slot's reads the slot's value from the payload file on an SPA first load, and from the document on hydration", async () => {
  const getWho = serverFunctionStub("who", {
    method: "GET",
    url: "/_hamur/fn/who",
  }) as unknown as () => Promise<unknown>
  const slotted: LazyRoute[] = [
    {
      ...routes[0]!,
      slots: {
        side: {
          routes: [
            {
              name: "index@side",
              path: "/",
              children: [],
              component: async () => ({ default: "side", reads: { who: read(getWho) } as unknown as Reads }),
              reads: { who: { h: "who" } },
            },
          ],
        },
      },
    },
  ]
  const seen: unknown[] = []
  const look = (how: string) => (ctx: Parameters<AdapterClientEntry["hydrate"]>[0]) =>
    void seen.push([how, ctx.payload.reads, ctx.tree.components[0]!.outlets?.side?.components.map((entry) => entry.id)])
  const adapter = { hydrate: look("hydrate"), mount: look("mount"), update() {} }
  const options = { routes: slotted, rootId: "__hamur", features: { reads: readsFeature }, adapter }
  const reads = { "index@side": { who: "file" } }
  const fetched: string[] = []
  const payloadFile = async (url: string) => (fetched.push(url), jsonResponse({ data: {}, reads }))
  const payload = { route: "index", data: {}, state: {}, config: { public: {} } }
  setPrerenderedData(true)
  try {
    install({ ...payload, serverRendered: false }, false)
    await withFetch(payloadFile, () => start(options))
    expect(fetched).toEqual([expect.stringContaining("/_payload.json")])
    install({ ...payload, reads, serverRendered: true })
    await withFetch(payloadFile, () => start(options))
  } finally {
    setPrerenderedData(false)
  }
  expect(fetched).toHaveLength(1)
  expect(seen).toEqual([
    ["mount", reads, ["index@side"]],
    ["hydrate", reads, ["index@side"]],
  ])
})

test("on an SPA first load a drop of the client data while a read runs sends it again, and the payload keeps when the reads were asked for", async () => {
  let calls = 0
  const getMe = Object.assign(
    async () => {
      if (++calls > 1) return "after"
      dropCachedData()
      return "before"
    },
    { id: "me" },
  )
  const reads = { me: read(getMe) } as unknown as Reads
  const seen: unknown[] = []
  const before = Date.now()
  install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  await start({
    routes: [
      { ...routes[0]!, component: async () => ({ default: "home", reads }), reads: { me: { h: "me", code: true } } },
    ],
    rootId: "__hamur",
    features: { reads: readsFeature },
    adapter: {
      hydrate() {},
      mount: ({ payload }) => {
        expect(payload.loadedAt).toBeGreaterThanOrEqual(before)
        seen.push(payload.reads)
      },
      update() {},
    },
  })
  expect(calls).toBe(2)
  expect(seen).toEqual([{ index: { me: "after" } }])
})

test.each([
  ["beside the page's module", undefined, [["read me", "read team"], ["module"]]],
  ["after middleware that switches the tenant", ["middleware"], [["module"], ["tenant"], ["read me", "read team"]]],
] as const)("on an SPA first load the reads of the page and its layout leave %s", async (_, waits, expected) => {
  const log: string[] = []
  const stub = (id: string) =>
    serverFunctionStub(id, { method: "GET", url: `/_hamur/fn/${id}` }) as unknown as () => Promise<unknown>
  const reads = { me: read(stub("me")) } as unknown as Reads
  const team = { team: read(stub("team")) } as unknown as Reads
  const seen: unknown[] = []
  install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  globalThis.fetch = (async (input: string) => {
    const name = input.split("?")[0]!.split("/").at(-1)!
    log.push(`read ${name}`)
    return new Response(stringify({ value: name }), { headers: { "x-hamur-fn": "value" } })
  }) as unknown as typeof fetch
  const middleware = async () => {
    await Bun.sleep(5)
    log.push("tenant")
  }
  await start({
    routes: [
      {
        ...routes[0]!,
        component: async () => {
          await Bun.sleep(5)
          if (!log.includes("module")) log.push("module")
          return { default: "home", reads, meta: waits ? { middleware } : {} }
        },
        reads: { me: { h: "me" } },
        ...(waits ? { waits } : {}),
      },
    ],
    layouts: {
      default: Object.assign(async () => ({ default: "layout", reads: team }), { reads: { team: { h: "team" } } }),
    },
    rootId: "__hamur",
    features: { reads: readsFeature },
    adapter: { hydrate() {}, mount: ({ payload }) => void seen.push(payload.reads), update() {} },
  })
  expect(expected.map((step) => log.splice(0, step.length).toSorted())).toEqual(expected.map((step) => [...step]))
  expect(log).toEqual([])
  expect(seen).toEqual([{ "layout:default": { team: "team" }, index: { me: "me" } }])
})

/** The first load of an SPA page that reads `me`, which `lazy` makes a lazy read, and whose module is `load`; `answer` gives the value, and the signal and the `cache` of each request are in `signals` and `caches`. */
async function firstLoad(load: (reads: Reads) => Promise<object>, answer: () => unknown, lazy = false) {
  const signals: AbortSignal[] = []
  const caches: Array<RequestCache | undefined> = []
  const mounted: Array<{ reads: unknown; error: unknown; aborted: boolean[] }> = []
  let page: Promise<object> | undefined
  const stub = serverFunctionStub("me", { method: "GET", url: "/_hamur/fn/me" }) as unknown as () => Promise<unknown>
  install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  globalThis.fetch = (async (input: string, init: RequestInit) => {
    if (!input.includes("/_hamur/fn/")) return new Response("{}")
    signals.push(init.signal!)
    caches.push(init.cache)
    const value = await Promise.race([
      answer(),
      new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason))),
    ])
    return new Response(stringify({ value }), { headers: { "x-hamur-fn": "value" } })
  }) as unknown as typeof fetch
  const failed = await start({
    routes: [
      {
        ...routes[0]!,
        component: () =>
          (page ??= load({ me: read(stub, undefined, { lazy }) } as unknown as Reads)) as ReturnType<
            LazyRoute["component"]
          >,
        reads: { me: { h: "me", ...(lazy ? { lazy: true as const } : {}) } },
      },
    ],
    rootId: "__hamur",
    errorPage: "E",
    features: { reads: readsFeature },
    adapter: {
      hydrate() {},
      mount: ({ payload }) =>
        void mounted.push({
          reads: payload.reads,
          error: payload.error,
          aborted: signals.map(({ aborted }) => aborted),
        }),
      update() {},
    },
  }).then(
    () => undefined,
    (error: unknown) => error,
  )
  return { signals, caches, mounted, failed }
}

test("on an SPA first load a lazy read does not hold the page, which shows its value once it is there", async () => {
  const answer = Promise.withResolvers<string>()
  const { signals, mounted } = await firstLoad(
    async (reads) => ({ default: "home", reads }),
    () => answer.promise,
    true,
  )
  expect(mounted).toHaveLength(1)
  const { me } = (mounted[0]!.reads as { index: { me: Promise<unknown> } }).index
  expect(settledOf(me)).toBeUndefined()
  answer.resolve("me")
  expect(await me).toBe("me")
  expect(signals.map(({ aborted }) => aborted)).toEqual([false])
})

test("on an SPA first load a middleware the page's module adds, which switches the tenant and removes itself, comes before the reads that count", async () => {
  let tenant = "old"
  const { signals, caches, mounted } = await firstLoad(
    async (reads) => {
      await Bun.sleep(5)
      const remove = addRouteMiddleware(async () => {
        remove()
        await fetch("/switch-tenant")
        tenant = "new"
      })
      return { default: "home", reads }
    },
    () => tenant,
  )
  expect(signals).toHaveLength(2)
  expect(caches).toEqual([undefined, "no-cache"])
  expect(mounted.map(({ reads }) => reads)).toEqual([{ index: { me: "new" } }])
})

describe("on an SPA first load a middleware that says readsWait: false", () => {
  /** The first load of a page with it; `log` has what `firstLoad`'s page and `run` did, in order. */
  const declaredLoad = (run: Middleware, answer: () => unknown, log: string[] = []) =>
    firstLoad(
      async (reads) => {
        await Bun.sleep(5)
        log.push("module")
        return { default: "home", reads, meta: { middleware: defineRouteMiddleware(run, { readsWait: false }) } }
      },
      () => (log.push("read"), answer()),
    )

  test("lets the reads leave beside the page's module", async () => {
    const log: string[] = []
    const run = async () => {
      await Bun.sleep(5)
      log.push("middleware")
    }
    const { mounted } = await declaredLoad(run, () => "me", log)
    expect(log).toEqual(["read", "module", "middleware"])
    expect(mounted.map(({ reads }) => reads)).toEqual([{ index: { me: "me" } }])
  })

  test("and calls refreshData() once it switched the tenant gives the new tenant's value alone", async () => {
    let tenant = "old"
    const { signals, mounted } = await declaredLoad(
      async () => {
        await fetch("/switch-tenant")
        tenant = "new"
        void refreshData()
      },
      () => tenant,
    )
    expect(signals).toHaveLength(2)
    expect(mounted.map(({ reads }) => reads)).toEqual([{ index: { me: "new" } }])
  })

  test.each<[what: string, run: Middleware]>([
    ["redirects", () => redirect("/login")],
    ["returns false", () => false],
    [
      "throws",
      () => {
        throw createError({ status: 403 })
      },
    ],
  ])("and %s aborts what was sent and shows no value", async (_, run) => {
    const { signals, mounted } = await declaredLoad(run, () => new Promise(() => {}))
    expect(signals.map(({ aborted }) => aborted)).toEqual([true])
    for (const { reads } of mounted) expect(JSON.stringify(reads ?? {})).not.toContain("me")
  })
})

test.each([
  [
    "module",
    async () => {
      throw new Error("no page")
    },
  ],
  [
    "query schema",
    async (reads: Reads) => ({
      default: "home",
      reads,
      search: {
        "~standard": {
          version: 1,
          vendor: "test",
          validate: () => {
            throw new Error("no query")
          },
        },
      },
    }),
  ],
])("on an SPA first load whose %s fails the reads sent beside it are aborted", async (_, load) => {
  const { signals, mounted, failed } = await firstLoad(
    async (reads) => {
      await Bun.sleep(5)
      return load(reads)
    },
    () => new Promise(() => {}),
  )
  expect(signals.map(({ aborted }) => aborted)).toEqual([true])
  expect(mounted.some(({ error }) => error) || failed !== undefined).toBe(true)
  for (const { aborted } of mounted) expect(aborted).toEqual([true])
})

test.each(["page", "slot"])(
  "on an SPA first load the redirect of a load of the %s that dropped the client data is followed",
  async (where) => {
    const getMe = Object.assign(async () => "me", { id: "me" })
    const reads = { me: read(getMe) } as unknown as Reads
    const leaving: Partial<LazyRoute> = {
      component: async () => ({ default: "home", reads }),
      reads: { me: { h: "me", code: true } },
      hasLoader: true,
      sharedLoader: async () => ({
        load: async () => {
          await Bun.sleep(5)
          dropCachedData()
          throw redirect("/login")
        },
      }),
    }
    const side: LazyRoute = {
      name: "index@side",
      path: "/",
      children: [],
      component: async () => ({ default: "side" }),
    }
    install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
    const replaced: string[] = []
    ;(location as unknown as { replace: (to: string) => void }).replace = (to) => void replaced.push(to)
    const mounted: unknown[] = []
    await start({
      routes: [
        where === "page"
          ? { ...routes[0]!, ...leaving }
          : { ...routes[0]!, slots: { side: { routes: [{ ...side, ...leaving }] } } },
      ],
      rootId: "__hamur",
      features: { reads: readsFeature },
      adapter: { hydrate() {}, mount: () => void mounted.push(where), update() {} },
    })
    expect(replaced).toEqual(["/login"])
    expect(mounted).toEqual([])
  },
)

test.each(["page", "slot"])(
  "on an SPA first load the redirect of a read of the %s that dropped the client data is followed",
  async (where) => {
    let calls = 0
    const getMe = Object.assign(
      async () => {
        await Bun.sleep(5)
        if (++calls === 1) dropCachedData()
        throw redirect("/login")
      },
      { id: "me" },
    )
    const reads = { me: read(getMe) } as unknown as Reads
    const leaving: Partial<LazyRoute> = {
      component: async () => ({ default: "home", reads }),
      reads: { me: { h: "me", code: true } },
    }
    const side: LazyRoute = {
      name: "index@side",
      path: "/",
      children: [],
      component: async () => ({ default: "side" }),
    }
    install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
    const replaced: string[] = []
    ;(location as unknown as { replace: (to: string) => void }).replace = (to) => void replaced.push(to)
    const mounted: unknown[] = []
    await start({
      routes: [
        where === "page"
          ? { ...routes[0]!, ...leaving }
          : { ...routes[0]!, slots: { side: { routes: [{ ...side, ...leaving }] } } },
      ],
      rootId: "__hamur",
      features: { reads: readsFeature },
      adapter: { hydrate() {}, mount: () => void mounted.push(where), update() {} },
    })
    expect(replaced).toEqual(["/login"])
    expect(mounted).toEqual([])
  },
)

test("the failed read of a slot shows its boundary in the outlet, on an SPA first load and from payload.slotErrors on hydration; uncovered it mounts the error page", async () => {
  const getSide = Object.assign(
    async () => {
      throw createError({ status: 503, message: "side down" })
    },
    { id: "side" },
  )
  const features = { reads: readsFeature }
  const slotted = (extra: Partial<LazyRoute>): LazyRoute[] => [
    {
      ...routes[0]!,
      slots: {
        side: {
          routes: [
            {
              name: "index@side",
              path: "/",
              children: [],
              component: async () => ({ default: "side", reads: { side: read(getSide) } as unknown as Reads }),
              reads: { side: { h: "side", code: true } },
              ...extra,
            },
          ],
        },
      },
    },
  ]
  const covered = slotted({ error: async () => ({ default: "SideError" }) })
  const seen: unknown[] = []
  const look = (how: string) => (ctx: Parameters<AdapterClientEntry["hydrate"]>[0]) => {
    const [first] = ctx.tree.components
    const shown = first!.outlets?.side?.components.at(-1)
    seen.push([
      how,
      first!.id,
      shown && [shown.id, shown.component, (shown.props as { error: { message: string } }).error.message],
      ctx.payload.slotErrors,
      ctx.payload.status,
    ])
  }
  const adapter = { hydrate: look("hydrate"), mount: look("mount"), update() {} }
  const errors: unknown[] = []
  const plugins = [record("hooks", (app) => void app.hooks!.hook("page:error", (error) => void errors.push(error)))]
  const slotErrors = {
    "index@side": {
      id: "index@side:error",
      error: { status: 503, message: "side down", route: "index@side", url: "/" },
    },
  }
  const spa = { route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }
  const original = console.error
  console.error = () => {}
  try {
    install(spa, false)
    await start({ routes: covered, rootId: "__hamur", adapter, errorPage: "E", plugins, features })
    expect(errors).toHaveLength(1)
    install({ ...spa, serverRendered: true, slotErrors })
    await start({ routes: covered, rootId: "__hamur", adapter, errorPage: "E", plugins, features })
    expect(errors).toHaveLength(1)
    install(spa, false)
    await start({ routes: slotted({}), rootId: "__hamur", adapter, errorPage: "E", features })
  } finally {
    console.error = original
  }
  expect(seen).toEqual([
    ["mount", "index", ["index@side:error", "SideError", "side down"], slotErrors, undefined],
    ["hydrate", "index", ["index@side:error", "SideError", "side down"], slotErrors, undefined],
    ["mount", "error", undefined, undefined, undefined],
  ])
})

type Listener = { type: string; fn: (event: Event) => void; capture: boolean }

/** A document that dispatches clicks through its capture and bubble listeners, with the globals a client navigation reads. */
function clickable() {
  const listeners: Listener[] = []
  const assigned: string[] = []
  Object.assign(document as unknown as Record<string, unknown>, {
    addEventListener: (type: string, fn: (event: Event) => void, capture?: boolean) =>
      void listeners.push({ type, fn, capture: capture === true }),
    removeEventListener: (type: string, fn: (event: Event) => void, capture?: boolean) => {
      const at = listeners.findIndex(
        (entry) => entry.type === type && entry.fn === fn && entry.capture === (capture === true),
      )
      if (at !== -1) listeners.splice(at, 1)
    },
    createElement: () => ({
      id: "",
      style: {},
      textContent: "",
      getAttribute: () => null,
      setAttribute() {},
      removeAttribute() {},
      remove() {},
    }),
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementsByName: () => [],
    activeElement: null,
    visibilityState: "visible",
  })
  ;(location as unknown as { assign: (to: string) => void }).assign = (to) => void assigned.push(to)
  const fakes: Record<string, unknown> = {
    requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
    scrollTo() {},
    scrollX: 0,
    scrollY: 0,
    HTMLAnchorElement: Object,
  }
  const before = new Map<string, PropertyDescriptor | undefined>()
  for (const key of Object.keys(fakes)) {
    before.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  }
  const click = (href: string): boolean => {
    let prevented = false
    const anchor = { getAttribute: (name: string) => (name === "href" ? href : null), hasAttribute: () => false }
    const event = {
      type: "click",
      target: { closest: () => anchor },
      composedPath: () => [anchor],
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      get defaultPrevented() {
        return prevented
      },
      preventDefault: () => void (prevented = true),
    }
    for (const capture of [true, false])
      for (const entry of listeners.filter((listener) => listener.type === "click" && listener.capture === capture))
        entry.fn(event as unknown as Event)
    return prevented
  }
  const restore = () => {
    for (const [key, descriptor] of before) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete (globalThis as Record<string, unknown>)[key]
    }
  }
  return { click, restore, listeners, assigned }
}

const pages: LazyRoute[] = [
  ...routes,
  { name: "about", path: "/about", children: [], component: async () => ({ default: "about" }) },
  { name: "contact", path: "/contact", children: [], component: async () => ({ default: "contact" }) },
]

const counted = (calls: string[]) =>
  record("count", (app) => void app.hooks.hook("app:mounted", () => void calls.push("app:mounted")))

test("with hydrationCanBeAborted the last click held before start navigates through update while hydrate is pending; app:mounted runs once and no capture listener is left", async () => {
  const page = clickable()
  let navigator: Navigator | undefined
  let finish: () => void = () => {}
  const calls: string[] = []
  try {
    const clicks = holdClicks()
    expect(page.click("/about")).toBe(true)
    expect(page.click("/contact")).toBe(true)
    await start({
      routes: pages,
      rootId: "__hamur",
      clicks,
      navigation: { focus: "none" as const },
      plugins: [counted(calls)],
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrationCanBeAborted: true,
        hydrate: () => new Promise<void>((resolve) => (finish = resolve)),
        mount() {},
        update: (ctx) => void calls.push(`update ${ctx.route.name}`),
      },
    })
    expect(calls).toEqual(["update contact", "app:mounted"])
    expect(page.listeners.filter((listener) => listener.type === "click" && listener.capture)).toEqual([])
    finish()
    await Bun.sleep(80)
    expect(calls).toEqual(["update contact", "app:mounted"])
    expect(page.assigned).toEqual([])
  } finally {
    navigator?.destroy()
    page.restore()
  }
})

test("with hydrationCanBeAborted a held click whose hydrate resolved first navigates after app:mounted", async () => {
  const page = clickable()
  let navigator: Navigator | undefined
  const calls: string[] = []
  try {
    const clicks = holdClicks()
    page.click("/about")
    await start({
      routes: pages,
      rootId: "__hamur",
      clicks,
      navigation: { focus: "none" as const },
      plugins: [counted(calls)],
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrationCanBeAborted: true,
        hydrate() {},
        mount() {},
        update: (ctx) => void calls.push(`update ${ctx.route.name}`),
      },
    })
    await Bun.sleep(80)
    expect(calls).toEqual(["app:mounted", "update about"])
  } finally {
    navigator?.destroy()
    page.restore()
  }
})

test("with hydrationCanBeAborted a held click loads its document when hydrate throws", async () => {
  const page = clickable()
  const g = globalThis as { reportError?: (error: unknown) => void }
  const originalReport = g.reportError
  g.reportError = () => {}
  let navigator: Navigator | undefined
  const calls: string[] = []
  try {
    const clicks = holdClicks()
    page.click("/about")
    await start({
      routes: pages,
      rootId: "__hamur",
      errorPage: "E",
      clicks,
      navigation: { focus: "none" as const },
      plugins: [counted(calls)],
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrationCanBeAborted: true,
        hydrate: () => {
          throw new Error("hydrate broke")
        },
        mount() {},
        update: (ctx) => void calls.push(`update ${ctx.route.name}`),
      },
    })
    await Bun.sleep(80)
    expect(calls.filter((call) => call === "app:mounted")).toHaveLength(1)
    expect(calls).toContain("update error")
    expect(calls).not.toContain("update about")
    expect(page.assigned).toEqual(["http://localhost/about"])
    expect(page.listeners.filter((listener) => listener.type === "click" && listener.capture)).toEqual([])
  } finally {
    g.reportError = originalReport
    navigator?.destroy()
    page.restore()
  }
})

test("without hydrationCanBeAborted a click while hydrate is pending is left to the browser; once it resolved the navigator takes clicks", async () => {
  const page = clickable()
  let navigator: Navigator | undefined
  let finish: () => void = () => {}
  let hydrating: () => void = () => {}
  const called = new Promise<void>((resolve) => (hydrating = resolve))
  const calls: string[] = []
  try {
    const run = start({
      routes: pages,
      rootId: "__hamur",
      navigation: { focus: "none" as const },
      plugins: [counted(calls)],
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrate: () =>
          new Promise<void>((resolve) => {
            finish = resolve
            hydrating()
          }),
        mount() {},
        update: (ctx) => void calls.push(`update ${ctx.route.name}`),
      },
    })
    await called
    expect(page.listeners.filter((listener) => listener.type === "click" && listener.capture)).toEqual([])
    expect(page.click("/about")).toBe(false)
    await Bun.sleep(20)
    expect(calls).toEqual([])
    finish()
    await run
    expect(page.click("/about")).toBe(true)
    await Bun.sleep(80)
    expect(calls).toEqual(["app:mounted", "update about"])
    expect(page.assigned).toEqual([])
  } finally {
    navigator?.destroy()
    page.restore()
  }
})

test("loadAppModules releases the held click as a document load when the app modules do not load; under the hash history it reloads", async () => {
  const page = clickable()
  const pushed: unknown[] = []
  history.pushState = (_state, _title, to) => void pushed.push(to)
  const capturing = () => page.listeners.filter((listener) => listener.type === "click" && listener.capture)
  try {
    seedStamp()
    const failed = holdClicks()
    page.click("/about")
    expect(await quietly(() => loadAppModules(flaky("modules", 2), failed))).toBeUndefined()
    expect(page.assigned).toEqual(["http://localhost/about"])
    expect(reloads).toBe(0)
    expect(capturing()).toEqual([])
    expect(page.click("/about")).toBe(false)

    const thrown = holdClicks("/", true)
    page.click("#/contact")
    await expect(
      loadAppModules(async () => {
        throw new Error("broken")
      }, thrown),
    ).rejects.toThrow("broken")
    expect(page.assigned).toEqual(["http://localhost/about"])
    expect(pushed).toEqual(["http://localhost/#/contact"])
    expect(reloads).toBe(1)
    expect(capturing()).toEqual([])
  } finally {
    page.restore()
  }
})

test("a data-only page hydrates the server's tree, then update paints the page with the payload's reads and nothing is fetched", async () => {
  const getPoints = serverFunctionStub("points", {
    method: "GET",
    url: "/_hamur/fn/points",
  }) as unknown as () => Promise<unknown>
  const chart: LazyRoute[] = [
    {
      name: "chart",
      path: "/",
      children: [],
      component: async () => ({ default: "Chart", reads: { points: read(getPoints) } as unknown as Reads }),
      reads: { points: { h: "points" } },
      pending: async () => ({ default: "Loading" }),
    },
  ]
  const layouts = { default: async () => ({ default: "Layout" }) }
  const calls: unknown[] = []
  const ids = (ctx: { tree: { components: Array<{ id: string; component: unknown; pending?: true }> } }) =>
    ctx.tree.components.map((entry) => [entry.id, entry.component, entry.pending === true])
  const reads = { chart: { points: [1, 2, 3] } }
  const payload = {
    route: "chart",
    data: {},
    reads,
    state: {},
    config: { public: {} },
    serverRendered: true,
    dataOnly: "chart",
  }
  const features = { reads: readsFeature }
  install(payload)
  await start({
    routes: chart,
    layouts,
    rootId: "__hamur",
    features,
    adapter: {
      hydrate: (ctx) => void calls.push(["hydrate", ids(ctx)]),
      mount: () => void calls.push(["mount"]),
      update: (ctx) => void calls.push(["update", ids(ctx), ctx.payload.reads]),
    },
  })
  expect(calls).toEqual([
    [
      "hydrate",
      [
        ["layout:default", "Layout", false],
        ["chart:pending", "Loading", true],
      ],
    ],
    [
      "update",
      [
        ["layout:default", "Layout", false],
        ["chart", "Chart", false],
      ],
      reads,
    ],
  ])
  expect(requests).toEqual([])

  install(payload)
  calls.length = 0
  await start({
    routes: [{ ...chart[0]!, pending: undefined }],
    layouts,
    rootId: "__hamur",
    features,
    adapter: {
      hydrate: (ctx) => void calls.push(["hydrate", ids(ctx)]),
      mount() {},
      update: (ctx) => void calls.push(["update", ids(ctx)]),
    },
  })
  expect(calls).toEqual([
    ["hydrate", [["layout:default", "Layout", false]]],
    [
      "update",
      [
        ["layout:default", "Layout", false],
        ["chart", "Chart", false],
      ],
    ],
  ])
})

test("a navigation that starts while a data-only page hydrates and never paints leaves the update to paint the page", async () => {
  const pages: LazyRoute[] = [
    {
      name: "chart",
      path: "/",
      children: [],
      component: async () => ({ default: "Chart" }),
      pending: async () => ({ default: "Loading" }),
    },
    {
      name: "blocked",
      path: "/blocked",
      children: [],
      component: async () => ({ default: "Blocked", meta: { middleware: () => false } }),
    },
  ]
  install({
    route: "chart",
    data: {},
    state: {},
    config: { public: {} },
    serverRendered: true,
    dataOnly: "chart",
  })
  const calls: unknown[] = []
  let navigator: Navigator | undefined
  let started: Promise<unknown> | undefined
  try {
    await start({
      routes: pages,
      rootId: "__hamur",
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrate: (ctx) => {
          calls.push(["hydrate", ctx.tree.components.map((entry) => entry.id)])
          started = ctx.navigator.navigate("/blocked").catch(() => {})
        },
        mount() {},
        update: (ctx) => void calls.push(["update", ctx.tree.components.map((entry) => entry.id)]),
      },
    })
    await started
    await Bun.sleep(20)
    expect(calls).toEqual([
      ["hydrate", ["chart:pending"]],
      ["update", ["chart"]],
    ])
  } finally {
    navigator?.destroy()
  }
})

const PART = "0123456789abcdef"
/** `/docs/a` and `/docs/b` below a page that reads `tree`, which takes `?v`, and `user`. */
const docsRoutes = (calls: string[], tree: (input: unknown) => unknown = () => ({ from: "handler" })): LazyRoute[] => {
  const handler = (id: string, run: (input: unknown) => unknown) =>
    Object.assign(async (input: unknown) => (calls.push(`read ${id}`), run(input)), { id })
  const reads = {
    tree: read(handler("tree", tree) as never),
    user: read(handler("user", () => "browser") as never),
  } as unknown as Reads
  return [
    {
      name: "docs",
      path: "/docs",
      reads: { tree: { h: "tree", i: { v: { "~s": "v" } }, code: true }, user: { h: "user", code: true } },
      component: async () => (calls.push("chunk docs"), { default: "docs", reads }),
      children: ["a", "b"].map((page) => ({
        name: `docs-${page}`,
        path: `/docs/${page}`,
        children: [],
        component: async () => (calls.push(`chunk docs-${page}`), { default: page }),
      })),
    },
  ]
}
const readsOfDocs = (payload: Payload) => (payload.reads as Record<string, Record<string, unknown>>).docs!

function linkedDocument(query = ""): void {
  install({
    route: "docs-a",
    data: {},
    reads: { docs: { user: "build" } },
    parts: { docs: { tree: PART } },
    state: {},
    config: { public: {} },
    serverRendered: true,
    prerendered: true,
    buildId: "b1",
  })
  ;(location as unknown as { href: string }).href = `http://localhost/docs/a${query}`
}

test("a document that links a part reads it after the plugins and the route chunks, before hydrate; hydrate gets the read without parts, and the first navigation does not fetch the part again", async () => {
  linkedDocument()
  const page = clickable()
  const calls: string[] = []
  const sent: string[] = []
  let hydrated: { docs: Record<string, unknown>; parts: boolean } | undefined
  let navigator: Navigator | undefined
  const updates: Payload[] = []
  try {
    await withFetch(
      async (input) => {
        const { pathname } = new URL(input, "http://localhost")
        sent.push(pathname)
        if (pathname === `/_hamur/payload/${PART}.json`) {
          calls.push("part")
          return new Response(stringify({ tree: [1, 2] }))
        }
        if (pathname === "/_payloads.json") return jsonResponse({ buildId: "b1", paths: ["/docs/a", "/docs/b"] })
        if (pathname === "/docs/b/_payload.json")
          return jsonResponse({
            route: "docs-b",
            data: {},
            reads: { docs: { user: "build" } },
            parts: { docs: { tree: PART } },
            state: {},
            buildId: "b1",
          })
        return new Response("missing", { status: 404 })
      },
      async () => {
        await start({
          routes: docsRoutes(calls),
          rootId: "__hamur",
          features: { reads: readsFeature },
          paths: { ...emptyClientPaths(), payloads: true },
          navigation: { focus: "none" as const },
          plugins: [record("plugin", () => void calls.push("plugin"))],
          onNavigator: (made) => void (navigator = made),
          adapter: {
            hydrate: ({ payload }) => {
              calls.push("hydrate")
              hydrated = { docs: { ...readsOfDocs(payload) }, parts: "parts" in payload }
            },
            mount() {},
            update: (ctx) => void updates.push(ctx.payload),
          },
        })
        await navigator!.navigate("/docs/b")
      },
    )
    expect(calls.slice(0, calls.indexOf("part"))).toEqual(["plugin", "chunk docs", "chunk docs-a"])
    expect(calls.indexOf("hydrate")).toBeGreaterThan(calls.indexOf("part"))
    expect(calls.filter((call) => call === "part" || call.startsWith("read "))).toEqual(["part"])
    expect(hydrated).toEqual({ docs: { user: "build", tree: { tree: [1, 2] } }, parts: false })
    expect(sent.filter((path) => path.startsWith("/_hamur/payload/"))).toEqual([`/_hamur/payload/${PART}.json`])
    expect(sent).toContain("/docs/b/_payload.json")
    expect(readsOfDocs(updates.at(-1)!).tree).toBe(hydrated!.docs.tree)
  } finally {
    navigator?.destroy()
    page.restore()
    setBuildId(undefined)
  }
})

test("a linked part that fails is read again after 250 ms, then its read alone runs with the input of the build before hydrate, with a warning and no reload", async () => {
  linkedDocument("?v=2")
  const warnings: unknown[] = []
  const original = console.warn
  console.warn = (value: unknown) => void warnings.push(value)
  let hydrated: Record<string, unknown> | undefined
  const parts: number[] = []
  const inputs: unknown[] = []
  const calls: string[] = []
  try {
    await withFetch(
      async (input) => {
        const { pathname } = new URL(input, "http://localhost")
        if (pathname.startsWith("/_hamur/payload/")) parts.push(Date.now())
        return new Response("missing", { status: 404 })
      },
      () =>
        start({
          routes: docsRoutes(calls, (input) => (inputs.push(input), { from: "handler" })),
          rootId: "__hamur",
          features: { reads: readsFeature },
          adapter: {
            hydrate: ({ payload }) => void (hydrated = { ...readsOfDocs(payload) }),
            mount() {},
            update() {},
          },
        }),
    )
  } finally {
    console.warn = original
    setBuildId(undefined)
  }
  expect(parts).toHaveLength(2)
  expect(parts[1]! - parts[0]!).toBeGreaterThanOrEqual(240)
  expect(warnings).toEqual([
    `[hamur] the payload part ${PART} of this page could not be read (404 /_hamur/payload/${PART}.json); its read runs in the browser`,
  ])
  expect(calls.filter((call) => call.startsWith("read "))).toEqual(["read tree"])
  expect(inputs).toEqual([{}])
  expect(hydrated).toEqual({ user: "build", tree: { from: "handler" } })
  expect(reloads).toBe(0)
})

test("a handler that redirects where a linked part could not be read leaves the document without hydrating it", async () => {
  linkedDocument()
  const replaced: string[] = []
  const hydrated: string[] = []
  ;(location as unknown as { replace: (to: string) => void }).replace = (to) => void replaced.push(to)
  const original = console.warn
  console.warn = () => {}
  try {
    await withFetch(
      async () => new Response("missing", { status: 404 }),
      () =>
        start({
          routes: docsRoutes([], () => redirect("/login")),
          rootId: "__hamur",
          features: { reads: readsFeature },
          adapter: { hydrate: () => void hydrated.push("hydrate"), mount() {}, update() {} },
        }),
    )
  } finally {
    console.warn = original
    setBuildId(undefined)
  }
  expect(replaced).toEqual(["/login"])
  expect(hydrated).toEqual([])
})

test("a part that a page and its slot link and that cannot be read is asked for both, with one warning", async () => {
  const getMe = Object.assign(async () => "handler", { id: "me" })
  const reading = {
    component: async () => ({ default: "page", reads: { me: read(getMe) } as unknown as Reads }),
    reads: { me: { h: "me", code: true as const } },
  }
  install({
    route: "index",
    data: {},
    parts: { index: { me: PART }, "index@side": { me: PART } },
    state: {},
    config: { public: {} },
    serverRendered: true,
    prerendered: true,
  })
  const warnings: unknown[] = []
  const original = console.warn
  console.warn = (value: unknown) => void warnings.push(value)
  let hydrated: unknown
  try {
    await withFetch(
      async () => new Response("missing", { status: 404 }),
      () =>
        start({
          routes: [
            {
              ...routes[0]!,
              ...reading,
              slots: { side: { routes: [{ name: "index@side", path: "/", children: [], ...reading }] } },
            },
          ],
          rootId: "__hamur",
          features: { reads: readsFeature },
          adapter: { hydrate: ({ payload }) => void (hydrated = payload.reads), mount() {}, update() {} },
        }),
    )
  } finally {
    console.warn = original
  }
  expect(warnings).toHaveLength(1)
  expect(hydrated).toEqual({ index: { me: "handler" }, "index@side": { me: "handler" } })
})

test("on a static build a linked part that fails twice rejects the start with the part named, without hydrate or a reload", async () => {
  linkedDocument()
  const hydrated: string[] = []
  const calls: string[] = []
  setPrerenderedData(true)
  try {
    await withFetch(
      async () => new Response("missing", { status: 404 }),
      async () =>
        void (await expect(
          start({
            routes: docsRoutes(calls),
            rootId: "__hamur",
            features: { reads: readsFeature },
            adapter: { hydrate: () => void hydrated.push("hydrate"), mount() {}, update() {} },
          }),
        ).rejects.toThrow(
          `the payload part ${PART} of this page could not be read (404 /_hamur/payload/${PART}.json); a static build has no server to ask instead`,
        )),
    )
  } finally {
    setPrerenderedData(false)
    setBuildId(undefined)
  }
  expect(hydrated).toEqual([])
  expect(calls.filter((call) => call.startsWith("read "))).toEqual([])
  expect(reloads).toBe(0)
})

test("a slot whose search schema refuses the query of the URL gets the read of a part that cannot be read, asked as the build asked it", async () => {
  const inputs: unknown[] = []
  const getTab = Object.assign(async (input: unknown) => (inputs.push(input), "handler"), { id: "tab" })
  const search = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (value: unknown) =>
        (value as { tab?: unknown }).tab === undefined ? { value } : { issues: [{ message: "no such tab" }] },
    },
  }
  const side: LazyRoute = {
    name: "index@side",
    path: "/",
    children: [],
    component: async () => ({
      default: "side",
      search: search as never,
      reads: { tab: read(getTab as never) } as unknown as Reads,
    }),
    reads: { tab: { h: "tab", i: { tab: { "~s": "tab" } }, code: true } },
  }
  install({
    route: "index",
    data: {},
    parts: { "index@side": { tab: PART } },
    state: {},
    config: { public: {} },
    serverRendered: true,
    prerendered: true,
  })
  ;(location as unknown as { href: string }).href = "http://localhost/?tab=bad"
  const original = console.warn
  console.warn = () => {}
  let hydrated: unknown
  try {
    await withFetch(
      async () => new Response("missing", { status: 404 }),
      () =>
        start({
          routes: [{ ...routes[0]!, slots: { side: { routes: [side] } } }],
          rootId: "__hamur",
          features: { reads: readsFeature },
          adapter: { hydrate: ({ payload }) => void (hydrated = payload.reads), mount() {}, update() {} },
        }),
    )
  } finally {
    console.warn = original
  }
  expect(inputs).toEqual([{}])
  expect(hydrated).toEqual({ "index@side": { tab: "handler" } })
})

test.each([
  ["without load files", false],
  ["with a load file", true],
] as const)(
  "on a static build a shell whose payload file names a part that cannot be read fails with the part named, %s",
  async (_, hasLoader) => {
    install({ route: "docs-a", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
    ;(location as unknown as { href: string }).href = "http://localhost/docs/a"
    const mounted: string[] = []
    const calls: string[] = []
    setPrerenderedData(true)
    try {
      await withFetch(
        async (input) =>
          new URL(input, "http://localhost").pathname === "/docs/a/_payload.json"
            ? jsonResponse({
                route: "docs-a",
                data: {},
                reads: { docs: { user: "build" } },
                parts: { docs: { tree: PART } },
                state: {},
              })
            : new Response("missing", { status: 404 }),
        async () =>
          void (await expect(
            start({
              routes: docsRoutes(calls).map((route) => (hasLoader ? { ...route, hasLoader } : route)),
              rootId: "__hamur",
              features: { reads: readsFeature },
              adapter: { hydrate() {}, mount: () => void mounted.push("mount"), update() {} },
            }),
          ).rejects.toThrow(
            `the payload part ${PART} of this page could not be read (404 /_hamur/payload/${PART}.json); a static build has no server to ask instead`,
          )),
      )
    } finally {
      setPrerenderedData(false)
    }
    expect(mounted).toEqual([])
    expect(calls.filter((call) => call.startsWith("read "))).toEqual([])
    expect(reloads).toBe(0)
  },
)

const resumable = (loaded: string[]) => ({
  routes: [
    {
      name: "index",
      path: "/",
      children: [],
      component: async () => (loaded.push("index"), { default: "home", meta: { title: "Home", track: loaded } }),
    },
    {
      name: "about",
      path: "/about",
      children: [],
      component: async () => (loaded.push("about"), { default: "about" }),
    },
  ] satisfies LazyRoute[],
  layouts: { default: async () => (loaded.push("layout"), { default: "L" }) },
  appRoot: async () => (loaded.push("app"), { default: "A" }),
  errorPage: async () => (loaded.push("error"), { default: "E" }),
  resumes: true,
  rootId: "__hamur",
})

test("with resumes a document the server rendered starts with no route, layout, app-root or error-page module; hydrate gets an empty tree and the payload's meta, params and search", async () => {
  install({
    route: { meta: { title: "Home" }, params: { id: 12 }, search: { q: "x" } },
    data: {},
    state: {},
    config: { public: {} },
    serverRendered: true,
  })
  const loaded: string[] = []
  let shown: { tree: unknown; meta: unknown; params: unknown; search: unknown } | undefined
  let navigator: Navigator | undefined
  try {
    await start({
      ...resumable(loaded),
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrate: (ctx) =>
          void (shown = { tree: ctx.tree, meta: ctx.route.meta, params: ctx.route.params, search: ctx.route.search }),
        mount() {},
        update() {},
      },
    })
    await Bun.sleep(5)
    expect(loaded).toEqual([])
    expect(shown).toEqual({
      tree: { components: [] },
      meta: { title: "Home" },
      params: { id: 12 },
      search: { q: "x" },
    })
  } finally {
    navigator?.destroy()
  }
})

const copy = { type: "module", src: "/_hamur/copy.js", "data-hamur-script": "" } as const

/** Stands for the page scripts' chunk and notes each list it is given. */
function scriptsFeature(shown: unknown[]) {
  const srcs = (tags: ReadonlyArray<{ src: string }>) => tags.map(({ src }) => src)
  const scripts = {
    show: async (tags: ReadonlyArray<{ src: string }>, first = false) => void shown.push([srcs(tags), first]),
    name: async (tags: ReadonlyArray<{ src: string }>) => void shown.push(["named", srcs(tags)]),
  }
  return { pageScripts: { pageScriptsOf: () => scripts } as unknown as typeof import("../app/page-scripts.ts") }
}

test("page scripts start after app:mounted and page:finish, again for a navigation to another path or query, and not for refresh()", async () => {
  const page = clickable()
  const shown: unknown[] = []
  let navigator: Navigator | undefined
  try {
    await start({
      ...resumable([]),
      resumes: false,
      head: { script: [copy] },
      navigation: { focus: "none" as const },
      features: scriptsFeature(shown),
      plugins: [
        record("order", (app) => {
          for (const name of ["app:mounted", "page:finish"] as const) app.hooks.hook(name, () => void shown.push(name))
        }),
      ],
      onNavigator: (made) => void (navigator = made),
      adapter: { hydrate() {}, mount() {}, update() {} },
    })
    await Bun.sleep(5)
    expect(shown.splice(0)).toEqual(["app:mounted", "page:finish", [["/_hamur/copy.js"], true]])
    await navigator!.navigate("/about")
    await Bun.sleep(5)
    expect(shown.splice(0)).toEqual(["page:finish", [["/_hamur/copy.js"], false]])
    await navigator!.navigate("/about?tab=2")
    await Bun.sleep(5)
    expect(shown.splice(0)).toEqual(["page:finish", [["/_hamur/copy.js"], false]])
    await navigator!.refresh()
    await Bun.sleep(5)
    expect(shown.filter((entry) => Array.isArray(entry) && entry[0] !== "named")).toEqual([])
  } finally {
    navigator?.destroy()
    page.restore()
  }
})

test("a page script a component names after its page was shown is named then, and one named while a navigation paints waits for the page", async () => {
  install({ route: { search: {} }, data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  const page = clickable()
  const shown: unknown[] = []
  let navigator: Navigator | undefined
  let head: Head | undefined
  const mountCopy = () => {
    const entry = head!.push({ script: [copy] })
    head!.apply()
    return entry
  }
  try {
    await start({
      ...resumable([]),
      resumes: false,
      navigation: { focus: "none" as const },
      features: scriptsFeature(shown),
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrate() {},
        mount: (ctx) => void (head = ctx.head as Head),
        async update() {
          mountCopy()
          await Bun.sleep(5)
        },
      },
    })
    await Bun.sleep(5)
    expect(shown).toEqual([])
    const entry = mountCopy()
    await Bun.sleep(5)
    expect(shown.splice(0)).toEqual([["named", ["/_hamur/copy.js"]]])
    entry.dispose()
    await navigator!.navigate("/about")
    await Bun.sleep(5)
    expect(shown).toEqual([[["/_hamur/copy.js"], false]])
  } finally {
    navigator?.destroy()
    page.restore()
  }
})

test("a page still painting when the next navigation is cancelled starts its scripts once it is painted, or painted again", async () => {
  for (const refreshes of [false, true]) {
    const page = clickable()
    const shown: unknown[] = []
    const paints: Array<() => void> = []
    let navigator: Navigator | undefined
    try {
      await start({
        ...resumable([]),
        resumes: false,
        head: { script: [copy] },
        navigation: { focus: "none" as const },
        features: scriptsFeature(shown),
        onNavigator: (made) => void (navigator = made),
        adapter: {
          hydrate() {},
          mount() {},
          update: () => (paints.length ? undefined : new Promise<void>((resolve) => void paints.push(resolve))),
        },
      })
      await Bun.sleep(5)
      shown.length = 0
      navigator!.beforeEach((to) => to.fullPath !== "/about?blocked=1")
      const about = navigator!.navigate("/about").catch(() => {})
      while (!paints.length) await Bun.sleep(1)
      const next = refreshes ? navigator!.refresh() : navigator!.navigate("/about?blocked=1").catch(() => {})
      await Bun.sleep(5)
      paints[0]!()
      await Promise.all([about, next])
      await Bun.sleep(5)
      const starts = shown.filter((entry) => Array.isArray(entry) && entry[0] !== "named")
      expect(starts, String(refreshes)).toEqual([[["/_hamur/copy.js"], false]])
    } finally {
      navigator?.destroy()
      page.restore()
    }
  }
})

test("a page that names no page script is shown too once one was asked for, so it replaces the one that waits", async () => {
  const page = clickable()
  const shown: unknown[] = []
  let navigator: Navigator | undefined
  try {
    let entry: ReturnType<Head["push"]> | undefined
    await start({
      ...resumable([]),
      resumes: false,
      navigation: { focus: "none" as const },
      features: scriptsFeature(shown),
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrate: (ctx) => void (entry = (ctx.head as Head).push({ script: [copy] })),
        mount() {},
        update: () => entry!.dispose(),
      },
    })
    await Bun.sleep(5)
    await navigator!.navigate("/about")
    await Bun.sleep(5)
    expect(shown).toEqual([
      [["/_hamur/copy.js"], true],
      [[], false],
    ])
  } finally {
    navigator?.destroy()
    page.restore()
  }
})

test("a resumed page's scripts started by themselves, so the first navigation is the first list; a page with none asks for nothing", async () => {
  for (const head of [{ script: [copy] }, {}]) {
    install({ route: { search: {} }, data: {}, state: {}, config: { public: {} }, serverRendered: true })
    const page = clickable()
    const shown: unknown[] = []
    let navigator: Navigator | undefined
    try {
      await start({
        ...resumable([]),
        head,
        navigation: { focus: "none" as const },
        features: scriptsFeature(shown),
        onNavigator: (made) => void (navigator = made),
        adapter: { hydrate() {}, mount() {}, update() {} },
      })
      await Bun.sleep(5)
      expect(shown).toEqual([])
      await navigator!.navigate("/about")
      await Bun.sleep(5)
      expect(shown).toEqual("script" in head ? [[["/_hamur/copy.js"], false]] : [])
    } finally {
      navigator?.destroy()
      page.restore()
    }
  }
})

test("with resumes the first navigation loads the page on screen beside the target, and page:beforeNavigate sees the meta its module exports", async () => {
  install({
    route: { meta: { title: "Home" }, search: {} },
    data: {},
    state: {},
    config: { public: {} },
    serverRendered: true,
  })
  const page = clickable()
  const loaded: string[] = []
  const before: unknown[] = []
  const updates: string[] = []
  let navigator: Navigator | undefined
  try {
    await start({
      ...resumable(loaded),
      navigation: { focus: "none" as const },
      plugins: [
        record("seen", (app) => void app.hooks.hook("page:beforeNavigate", ({ from }) => void before.push(from?.meta))),
      ],
      onNavigator: (made) => void (navigator = made),
      adapter: { hydrate() {}, mount() {}, update: (ctx) => void updates.push(ctx.route.name) },
    })
    expect(loaded).toEqual([])
    await navigator!.navigate("/about")
    expect(loaded.toSorted()).toEqual(["about", "app", "error", "index", "layout"])
    expect(before).toEqual([{ title: "Home", track: loaded }])
    expect(updates).toEqual(["about"])
  } finally {
    navigator?.destroy()
    page.restore()
  }
})

test("with resumes a click the start trigger held is handed to the navigator", async () => {
  install({ route: { meta: {}, search: {} }, data: {}, state: {}, config: { public: {} }, serverRendered: true })
  const page = clickable()
  const loaded: string[] = []
  const updates: string[] = []
  let navigator: Navigator | undefined
  try {
    const clicks = holdClicks()
    page.click("/about")
    await start({
      ...resumable(loaded),
      clicks,
      navigation: { focus: "none" as const },
      onNavigator: (made) => void (navigator = made),
      adapter: { hydrate() {}, mount() {}, update: (ctx) => void updates.push(ctx.route.name) },
    })
    await Bun.sleep(80)
    expect(updates).toEqual(["about"])
    expect(page.assigned).toEqual([])
  } finally {
    navigator?.destroy()
    page.restore()
  }
})

test("with resumes a route the browser renders mounts as before: its modules, layout, app root and error page load first", async () => {
  install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
  const loaded: string[] = []
  let components: unknown[] | undefined
  let navigator: Navigator | undefined
  try {
    await start({
      ...resumable(loaded),
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrate() {},
        mount: (ctx) => void (components = ctx.tree.components.map((entry) => entry.component)),
        update() {},
      },
    })
    expect([...new Set(loaded)].toSorted()).toEqual(["app", "error", "index", "layout"])
    expect(components).toEqual(["A", "L", "home"])
  } finally {
    navigator?.destroy()
  }
})

test("with resumes a data-only page loads its modules on load and its update renders the page", async () => {
  install({ route: "index", data: {}, state: {}, config: { public: {} }, serverRendered: true, dataOnly: "index" })
  const loaded: string[] = []
  const updates: unknown[][] = []
  let navigator: Navigator | undefined
  try {
    await start({
      ...resumable(loaded),
      onNavigator: (made) => void (navigator = made),
      adapter: {
        hydrate() {},
        mount() {},
        update: (ctx) => void updates.push(ctx.tree.components.map((entry) => entry.component)),
      },
    })
    await Bun.sleep(5)
    expect([...new Set(loaded)].toSorted()).toEqual(["app", "error", "index", "layout"])
    expect(updates).toEqual([["A", "L", "home"]])
  } finally {
    navigator?.destroy()
  }
})

for (const [label, route, loads] of [
  ["200.html, which names no route, gets", undefined, true],
  ["the document of another page gets", "index", true],
  ["its own document has", "item", false],
] as const)
  test(`a page the browser renders from ${label} the stylesheets of its route before it mounts`, async () => {
    install({ ...(route ? { route } : {}), data: {}, state: {}, config: { public: {} }, serverRendered: false }, false)
    ;(location as unknown as { href: string }).href = "http://localhost/item/1"
    const dom = installHead([
      { href: "/_hamur/app.css", scoped: false },
      { href: "/_hamur/root.css" },
      { href: `/_hamur/${route === "item" ? "item" : "home"}.css` },
    ])
    const asked: string[] = []
    ;(globalThis as unknown as { fetch: unknown }).fetch = async (url: string) => {
      asked.push(url)
      return Response.json({
        keys: [],
        imports: [],
        dynamic: {},
        files: [],
        styles: ["home", "item", "root"],
        css: { root: 2, "route/index": 0, "route/item": 1 },
      })
    }
    const globals = ["_preload", "_import", "_prefetch", "_render"].map((name) => appGlobal(name))
    const before = globals.map((name) => Object.getOwnPropertyDescriptor(globalThis, name))
    installPreload("/_hamur/graph.json")
    const mounted: string[][] = []
    let navigator: Navigator | undefined
    try {
      const started = start({
        routes: [
          ...routes,
          { name: "item", path: "/item/:id", children: [], component: async () => ({ default: "i" }) },
        ],
        rootId: "__hamur",
        onNavigator: (made) => void (navigator = made),
        adapter: { hydrate() {}, mount: () => void mounted.push(dom.hrefs()), update() {} },
      })
      if (loads) {
        for (let turn = 0; turn < 20 && !dom.find("/_hamur/item.css"); turn++) await idle()
        await idle()
        expect(mounted).toEqual([])
        dom.find("/_hamur/item.css").fire("load")
      }
      await started
      expect(mounted).toEqual([["/_hamur/app.css (global)", "/_hamur/root.css", "/_hamur/item.css"]])
      expect(asked).toEqual(loads ? ["/_hamur/graph.json"] : [])
    } finally {
      navigator?.destroy()
      for (const [at, name] of globals.entries()) {
        const descriptor = before[at]
        if (descriptor) Object.defineProperty(globalThis, name, descriptor)
        else delete (globalThis as Record<string, unknown>)[name]
      }
    }
  })
