import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from "bun:test"
import { parse, stringify } from "../../shared/serialize.ts"
import { appRoots } from "../../shared/app-id.ts"
import { createAppUpdate } from "../app-update.ts"
import { permanentRedirect, redirect, rewrite, setNavigateTarget } from "../redirect.ts"
import { createHooks } from "../../hooks/index.ts"
import { reportClientError } from "../client-error.ts"
import {
  clearError,
  createError,
  forbidden,
  notFound,
  setErrorStore,
  showError,
  unauthorized,
  type HamurError,
} from "../error.ts"
import { createHead, type Head, type HeadDocument, type HeadInput } from "../head.ts"
import type { AppHooks } from "../hooks.ts"
import { CHUNK_FAILED_MESSAGE, RELOAD_KEY, holdChunks, setChunkErrors, type ChunkErrorInfo } from "../chunk.ts"
import { FEATURE_CHUNKS } from "../features.ts"
import * as refreshFeature from "./refresh.ts"
import * as shallowFeature from "./shallow.ts"
import * as interceptsFeature from "./intercept.ts"
import * as pendingFeature from "./pending.ts"
import { setFunctionPage } from "../function-page.ts"
import { createFixedSource } from "../fixed-params.ts"
import {
  createNavigator,
  functionPageOf,
  navigatorReady,
  speculated,
  type NavigationState,
  type Navigator,
  type NavigatorOptions,
} from "./index.ts"
import { enhance } from "../forms.ts"
import { serverFunctionStub } from "../server-function.ts"
import { siteConfigOf, type AppContext } from "../app.ts"
import { syncSiteHead } from "../head-defaults.ts"
import { createState } from "../state.ts"
import { asyncDataKey, createAsyncData } from "../async-data.ts"
import { setDevWarnings, type NavigationWait } from "../dev-warn.ts"
import { setBuildId, setPrerenderedData } from "../data.ts"
import { emptyClientPaths } from "../client-paths.ts"
import type { LazyRoute } from "../routes.ts"
import type { LoaderContext, LoaderModule } from "../loader.ts"
import { postsSearch, schemaOf } from "../../../../../tests/utils/search.ts"
import { FakeEl } from "../../../../../tests/utils/fake-element.ts"
import type { StandardSchemaV1 } from "../../server/standard-schema.ts"
import { createRouterApi } from "../router-api.ts"
import { defineSearchCodec, setSearchCodec } from "../search-codec.ts"
import * as offlineRetryFeature from "../offline-retry.ts"
import { matchAppRule } from "../../shared/route-rules.ts"
import { routeStateOf } from "../../adapter/route-state.ts"
import { createRouteAnnouncer } from "../announcer.ts"
import { setLinkState } from "../link.ts"
import { linkPending } from "../link-pending.ts"
import { disableScrollHandling } from "../navigation.ts"
import { createBlocker } from "../blocker.ts"
import { hashHistory } from "../history.ts"
import type { PageMeta, ResolvedRoute } from "../../adapter/types.ts"
import { setReroute, type Reroute } from "../../shared/reroute.ts"
import type { Middleware, MiddlewareRecord } from "../middleware.ts"
import { setPageLayout } from "../page-layout.ts"
import { createRouteContext } from "../route-context.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { createActionRunner } from "../action-runner.ts"
import { takeServerHTML } from "../server-component.ts"
import type { Handler } from "../server-function.ts"

interface FakeForm {
  entries: Array<[string, string | File]>
  attributes: Record<string, string>
  resets: number
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
  reset(): void
}
interface FakeSubmitter {
  name?: string
  value?: string
  attributes: Record<string, string>
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
}

const NativeFormData = globalThis.FormData
/** `new FormData(form, submitter)` over the fake forms: the form's entries, then the submitter's `name=value`. */
class FormOf extends NativeFormData {
  constructor(form?: unknown, submitter?: unknown) {
    super()
    for (const [name, value] of (form as FakeForm | undefined)?.entries ?? []) this.append(name, value)
    const button = submitter as FakeSubmitter | null | undefined
    if (button?.name) this.append(button.name, button.value ?? "")
  }
}

const jsonResponse = (value: unknown, init: ResponseInit = {}) =>
  new Response(stringify(value), { ...init, headers: { "content-type": "application/json" } })

const KEYS = [
  "location",
  "history",
  "document",
  "requestAnimationFrame",
  "scrollTo",
  "scrollX",
  "scrollY",
  "addEventListener",
  "removeEventListener",
  "sessionStorage",
  "FormData",
] as const
const saved = new Map<string, PropertyDescriptor | undefined>()
const g = globalThis as Record<string, unknown> & { reportError?: (error: unknown) => void }
let assigned: string[]
let goes: number[]
let scrolled: Array<[number, number]>
let session: Map<string, string>
type Listeners = Map<string, Array<(event: never) => void>>
let windowListeners: Listeners
let documentListeners: Listeners
let navigator: Navigator | undefined
let browserReplaceState: History["replaceState"]
const root = {} as Element
/** A `load` for each route with a loader that reads what the test's `fetch` answers for the page, as a stub call would. */
const withLoads = (routes: LazyRoute[], fetcher: NavigatorOptions["fetch"]): LazyRoute[] =>
  routes.map((record) => ({
    ...record,
    ...(record.children ? { children: withLoads(record.children, fetcher) } : {}),
    ...(record.hasLoader && !record.sharedLoader
      ? {
          sharedLoader: async (): Promise<LoaderModule> => ({
            load: async (context: LoaderContext) => {
              const { url, signal, prime, depends } = context as LoaderContext & { signal: AbortSignal }
              const response = await fetcher!(`${url.pathname}${url.search}`, {
                headers: { accept: "application/json" },
                signal,
              })
              const {
                redirect: to,
                routes: answers,
                document,
                replace,
                async: primed = {},
                deps = {},
              } = parse(await response.text()) as {
                redirect?: string
                routes?: Record<string, { error?: unknown }>
                document?: true
                replace?: true
                async?: Record<string, { data: unknown }>
                deps?: Record<string, string[]>
              }
              depends(...(deps[record.name] ?? []))
              for (const [key, entry] of Object.entries(primed)) prime(key, entry.data)
              if (to) throw redirect(to, { ...(document ? { document } : {}), ...(replace ? { replace } : {}) })
              const answer = answers?.[record.name]
              if (answer?.error) throw answer.error
              return answer
            },
          }),
        }
      : {}),
  }))

/** The navigator's parts the entry imports when the config or the route tree asks; a test leaves one out by passing it `undefined`. */
const NAVIGATOR_PARTS = {
  refresh: refreshFeature,
  shallow: shallowFeature,
  intercepts: interceptsFeature,
  pendingComponents: pendingFeature,
}

const makeNavigator = (options: Omit<NavigatorOptions, "app"> & { app?: AppContext }) => {
  const made = createNavigator({
    app: testApp(),
    ...options,
    features: { ...NAVIGATOR_PARTS, ...options.features },
    routes: options.fetch ? withLoads(options.routes, options.fetch) : options.routes,
  })
  setFunctionPage(functionPageOf(made))
  return made
}
const testApp = (overrides: Partial<AppContext> = {}): AppContext => ({
  state: createState(),
  asyncData: createAsyncData(),
  hooks: createHooks<AppHooks>(),
  config: { public: {} },
  head: {
    push: () => ({ patch() {}, dispose() {} }),
    render: () => ({ title: "", head: "", htmlAttrs: "", bodyAttrs: "" }) as unknown as ReturnType<Head["render"]>,
    apply() {},
  },
  modulePayload: {},
  ...overrides,
})

const listen = (listeners: Listeners) => (type: string, fn: (event: never) => void) =>
  void listeners.set(type, [...(listeners.get(type) ?? []), fn])

function install(): void {
  assigned = []
  goes = []
  scrolled = []
  session = new Map()
  windowListeners = new Map()
  documentListeners = new Map()
  let href = "http://localhost/"
  const history = {
    state: null as unknown,
    length: 1,
    scrollRestoration: "auto",
    replaceState(state: unknown, _title: string, to?: string) {
      history.state = state
      if (to) href = new URL(to, href).href
    },
    pushState(state: unknown, _title: string, to?: string) {
      history.state = state
      history.length++
      if (to) href = new URL(to, href).href
    },
    go: (delta: number) => void goes.push(delta),
  }
  const element = () => ({ id: "", style: {}, textContent: "", setAttribute() {} })
  const fakes: Record<string, unknown> = {
    location: {
      get href() {
        return href
      },
      origin: "http://localhost",
      assign: (to: string) => assigned.push(to),
      reload: () => assigned.push("reload"),
      replace: (to: string) => assigned.push(`replace ${to}`),
    },
    history,
    document: {
      title: "",
      body: { append() {} },
      addEventListener: listen(documentListeners),
      removeEventListener() {},
      dispatchEvent(event: Event) {
        for (const fn of documentListeners.get(event.type) ?? []) fn(event as never)
        return !event.defaultPrevented
      },
      getElementById: () => null,
      getElementsByName: () => [],
      createElement: element,
    },
    requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
    scrollTo: (x: number, y: number) => void scrolled.push([x, y]),
    scrollX: 0,
    scrollY: 0,
    addEventListener: listen(windowListeners),
    removeEventListener() {},
    sessionStorage: {
      getItem: (name: string) => session.get(name) ?? null,
      setItem: (name: string, value: string) => void session.set(name, value),
    },
    FormData: FormOf,
  }
  browserReplaceState = history.replaceState
  for (const key of KEYS) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  }
}

beforeEach(install)
afterEach(() => {
  navigator?.destroy()
  navigator = undefined
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete g[key]
  }
})

const page = (name: string, path: string, hasLoader = false): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
  ...(hasLoader ? { hasLoader } : {}),
})

const routes = [
  page("index", "/"),
  page("slow", "/slow", true),
  page("fast", "/fast", true),
  page("plain", "/plain"),
  page("login", "/login"),
]

function setup(
  respond: (url: string, signal: AbortSignal) => Promise<Response>,
  extra: Partial<NavigatorOptions> = {},
) {
  const updates: Array<{ route: string; data: unknown; path: string }> = []
  const requests: Array<{ url: string; signal: AbortSignal; accept: string | null }> = []
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: {
      update: (ctx) => void updates.push({ route: ctx.route.name, data: ctx.payload.data, path: ctx.url.pathname }),
    },
    fetch: async (input, init) => {
      requests.push({ url: input, signal: init!.signal!, accept: new Headers(init!.headers).get("accept") })
      return respond(input, init!.signal!)
    },
    ...extra,
  })
  return { updates, requests, navigator }
}

const routesAnswer = (routes: object) => jsonResponse({ routes })

/** What the browser does on back/forward: the URL and `history.state` move, then `popstate` fires. */
function pop(to: string, state: unknown): void {
  browserReplaceState.call(history, state, "", to)
  for (const fn of windowListeners.get("popstate") ?? []) fn({ state } as never)
}

const entry = () => history.state as { hamurKey: string; hamurIndex: number }

async function userScroll(y: number): Promise<void> {
  ;(globalThis as { scrollY: number }).scrollY = y
  for (const fn of windowListeners.get("scroll") ?? []) fn({} as never)
  await Bun.sleep(1)
}

test("a route without a loader does not fetch data", async () => {
  const { updates, requests, navigator } = setup(async () => routesAnswer({}))
  await navigator.navigate("/plain")
  expect(requests).toHaveLength(0)
  expect(updates).toEqual([{ route: "plain", data: {}, path: "/plain" }])
})

test("a newer navigation aborts the older data fetch and only the newer one renders", async () => {
  const { updates, requests, navigator } = setup((url, signal) =>
    url.includes("slow")
      ? new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)))
      : Promise.resolve(routesAnswer({ fast: "F" })),
  )
  const first = navigator.navigate("/slow")
  await Bun.sleep(0)
  const second = navigator.navigate("/fast")
  await Promise.all([first, second])
  expect(requests[0]!.signal.aborted).toBe(true)
  expect(requests[1]!.signal.aborted).toBe(false)
  expect(updates).toEqual([{ route: "fast", data: { fast: "F" }, path: "/fast" }])
  expect(assigned).toEqual([])
})

test("a redirect answer navigates to its target", async () => {
  const { updates, navigator } = setup(async () => jsonResponse({ redirect: "/login" }))
  await navigator.navigate("/fast")
  expect(updates).toEqual([{ route: "login", data: {}, path: "/login" }])
})

test("a navigation to a page whose meta says scripts: false is a full load", async () => {
  const bare: LazyRoute = {
    ...page("bare", "/bare"),
    component: async () => ({ default: "bare", meta: { scripts: false } }),
  }
  const updates: string[] = []
  navigator = makeNavigator({
    root,
    routes: [...routes, bare],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.route.name) },
  })
  await navigator.navigate("/bare")
  expect(updates).toEqual([])
  expect(assigned).toEqual(["http://localhost/bare"])
})

test("a resumed first page loads none of its modules or the error page until the first navigation, which loads them beside the target's; its hooks and guards see the meta its module exports", async () => {
  const loaded: string[] = []
  const track = () => {}
  const index: LazyRoute = {
    ...page("index", "/"),
    component: async () => (loaded.push("index"), { default: "index", meta: { title: "Home", track } }),
  }
  const about: LazyRoute = {
    ...page("about", "/about"),
    component: async () => (loaded.push("about"), { default: "about" }),
  }
  const app = testApp()
  const before: unknown[] = []
  app.hooks!.hook("page:beforeNavigate", ({ from }) => void before.push(from?.meta))
  const updates: string[] = []
  navigator = makeNavigator({
    root,
    routes: [index, about],
    baseURL: "/",
    app,
    route: {
      name: "index",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: { title: "Home" },
      matched: [],
    },
    payload: { route: { meta: { title: "Home" }, search: {} }, data: {}, state: {}, config: {}, serverRendered: true },
    hydrated: true,
    resumed: true,
    loadErrorPage: async () => (loaded.push("error"), { default: "E" }),
    adapter: { update: (ctx) => void updates.push(ctx.route.name) },
  })
  const after: unknown[] = []
  navigator.afterEach((_to, from) => void after.push(from?.meta))
  navigatorReady(navigator)
  await Bun.sleep(5)
  expect(loaded).toEqual([])
  await navigator.navigate("/about")
  expect(loaded.toSorted()).toEqual(["about", "error", "index"])
  expect(before).toEqual([{ title: "Home", track }])
  expect(after).toEqual([{ title: "Home", track }])
  expect(updates).toEqual(["about"])
  await navigator.navigate("/")
  expect(loaded.filter((name) => name === "error")).toEqual(["error"])
})

/** A navigator on a resumed `/` whose module exports `meta` and `exports`, and whose shown route carries `shownMeta`. */
function resumedIndex(shownMeta: Record<string, unknown>, exports: Record<string, unknown> = {}) {
  const loaded: string[] = []
  const track = () => {}
  const index: LazyRoute = {
    ...page("index", "/"),
    component: async () => (loaded.push("index"), { default: "index", meta: { title: "Home", track }, ...exports }),
  }
  const about: LazyRoute = {
    ...page("about", "/about"),
    component: async () => (loaded.push("about"), { default: "about" }),
  }
  const app = testApp()
  const before: unknown[] = []
  app.hooks!.hook("page:beforeNavigate", ({ from }) => void before.push(from?.meta))
  const updates: Array<{ route: string; error?: unknown }> = []
  navigator = makeNavigator({
    root,
    routes: [index, about],
    baseURL: "/",
    app,
    route: {
      name: "index",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: shownMeta,
      matched: [],
    },
    payload: { route: { meta: shownMeta, search: {} }, data: {}, state: {}, config: {}, serverRendered: true },
    hydrated: true,
    resumed: true,
    loadErrorPage: async () => (loaded.push("error"), { default: "E" }),
    adapter: { update: (ctx) => void updates.push({ route: ctx.route.name, error: ctx.payload.error }) },
  })
  navigatorReady(navigator)
  return { app, loaded, before, updates, track, navigator }
}

test("the route rebuilt for a resumed page keeps the layout the page on screen was given", async () => {
  const { before, track, navigator } = resumedIndex({ title: "Home", layout: "side" })
  await navigator.navigate("/about")
  expect(before).toEqual([{ title: "Home", track, layout: "side" }])
})

test("the first shallow navigation of a resumed page sees the rebuilt route as from", async () => {
  const { before, track, navigator } = resumedIndex({ title: "Home" })
  await navigator.navigate("/?x=1", { shallow: true })
  expect(before).toEqual([{ title: "Home", track }])
})

test("a navigation that starts while a resumed page rebuilds its route waits for it, so the rebuilt route never replaces the newer page", async () => {
  const gate = Promise.withResolvers<void>()
  const search = {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: async (value: unknown) => (await gate.promise, { value }),
    },
  }
  const { app, navigator, updates } = resumedIndex({ title: "Home" }, { search })
  const from: unknown[] = []
  app.hooks!.hook("page:beforeNavigate", ({ from: left }) => void from.push(left?.name))
  const older = navigator.navigate("/about")
  await Bun.sleep(5)
  const newer = navigator.navigate("/about?x=1")
  await Bun.sleep(5)
  gate.resolve()
  await Promise.all([older, newer])
  expect(updates.at(-1)?.route).toBe("about")
  await navigator.navigate("/about?y=2")
  expect(from.at(-1)).toBe("about")
})

test("showError on a resumed page loads the error page and paints it", async () => {
  const { app, loaded, updates } = resumedIndex({ title: "Home" })
  setErrorStore(app.error)
  try {
    showError(createError({ status: 409, message: "conflict" }))
    await until(() => updates.length === 1)
    expect(loaded).toEqual(["error"])
    expect(updates).toEqual([{ route: "error", error: { url: "/", route: "index", status: 409, message: "conflict" } }])
  } finally {
    setErrorStore(undefined)
  }
})

describe("reloadOnNavigate", () => {
  const knownUpdate = async (reloadOnNavigate: boolean) => {
    const app = testApp()
    const store = createAppUpdate(app)
    store.start(
      { buildId: "old", baseURL: "/", pollInterval: false, reloadOnNavigate },
      {
        fetch: async () => Response.json({ buildId: "new", time: 1 }),
        now: () => 0,
        setInterval: () => undefined,
        document: { visibilityState: "visible", addEventListener() {} },
      },
    )
    const updates: string[] = []
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (ctx) => void updates.push(ctx.route.name) },
      app,
    })
    return { store, updates, navigator }
  }

  test("before an update is known a navigation stays on the client", async () => {
    const app = testApp()
    const updates: string[] = []
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (ctx) => void updates.push(ctx.route.name) },
      app,
    })
    await navigator.navigate("/plain")
    expect(updates).toEqual(["plain"])
    expect(assigned).toEqual([])
  })

  test("with an update known the next navigation is a full load of its target", async () => {
    const { store, updates, navigator } = await knownUpdate(true)
    expect(await store.check()).toBe(true)
    await navigator.navigate("/plain")
    expect(updates).toEqual([])
    expect(assigned).toEqual(["http://localhost/plain"])
  })

  test("with a reload stamp for the target within the ttl it stays a client navigation", async () => {
    const { store, updates, navigator } = await knownUpdate(true)
    expect(await store.check()).toBe(true)
    seedStamp("http://localhost/plain")
    await navigator.navigate("/plain")
    expect(updates).toEqual(["plain"])
    expect(assigned).toEqual([])
  })

  test("the reload of an update leaves the reload stamp of its target", async () => {
    const { store, navigator } = await knownUpdate(true)
    expect(await store.check()).toBe(true)
    await navigator.navigate("/plain")
    expect(JSON.parse(stamp()!).url).toBe("http://localhost/plain")
  })

  test("with reloadOnNavigate false it stays a client navigation", async () => {
    const { store, updates, navigator } = await knownUpdate(false)
    expect(await store.check()).toBe(true)
    await navigator.navigate("/plain")
    expect(updates).toEqual(["plain"])
    expect(assigned).toEqual([])
  })
})

test("a navigation to an island page is a full load that never loads its module", async () => {
  let loaded = false
  const islands: LazyRoute = {
    ...page("post", "/post"),
    islands: true,
    component: async () => ((loaded = true), { default: "post" }),
  }
  const updates: string[] = []
  navigator = makeNavigator({
    root,
    routes: [...routes, islands],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.route.name) },
  })
  await navigator.navigate("/post")
  expect(updates).toEqual([])
  expect(loaded).toBe(false)
  expect(assigned).toEqual(["http://localhost/post"])
})

test("a failing loader falls back to a full load of the target", async () => {
  const original = console.error
  console.error = () => {}
  try {
    const { updates, navigator } = setup(async () => jsonResponse({ routes: { fast: { error: new Error("x") } } }))
    await navigator.navigate("/fast")
    expect(updates).toHaveLength(0)
    expect(assigned).toEqual(["http://localhost/fast"])
  } finally {
    console.error = original
  }
})

test("after a navigation the adapter gets route.meta merged from the loaded modules", async () => {
  const metas: unknown[] = []
  navigator = makeNavigator({
    root,
    routes: [
      {
        name: "a",
        path: "/a",
        component: async () => ({ default: "a", meta: { layout: "x", section: "a" } }),
        children: [
          {
            name: "a-b",
            path: "/a/b",
            component: async () => ({ default: "b", meta: { section: "b" } }),
            children: [],
          },
        ],
      },
    ],
    layouts: { x: async () => ({ default: "X" }) },
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void metas.push(ctx.route.meta) },
  })
  await navigator.navigate("/a/b")
  expect(metas).toEqual([{ layout: "x", section: "b" }])
})

test("a navigation renders the page inside the layout its meta names", async () => {
  const trees: unknown[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("plain", "/plain"),
      { ...page("admin", "/admin"), component: async () => ({ default: "admin", meta: { layout: "admin" } }) },
    ],
    layouts: { default: async () => ({ default: "D" }), admin: async () => ({ default: "A" }) },
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void trees.push(ctx.tree.components.map((entry) => `${entry.id}=${entry.component}`)) },
  })
  await navigator.navigate("/plain")
  await navigator.navigate("/admin")
  expect(trees).toEqual([
    ["layout:default=D", "plain=plain"],
    ["layout:admin=A", "admin=admin"],
  ])
})

test("a client navigation takes the layout of the client path list's rules; meta.layout wins", async () => {
  const trees: unknown[] = []
  const calls: string[] = []
  const log =
    (name: string): Middleware =>
    (to) =>
      void calls.push(`${name} ${to.path}`)
  navigator = makeNavigator({
    root,
    routes: [
      page("plain", "/plain"),
      page("admin-x", "/admin/x"),
      page("quiet", "/quiet"),
      {
        ...page("admin-own", "/admin/own"),
        component: async () => ({ default: "admin-own", meta: { layout: "admin", middleware: [log("audit")] } }),
      },
    ],
    layouts: {
      default: async () => ({ default: "D" }),
      admin: async () => ({ default: "A" }),
      wide: async () => ({ default: "W" }),
    },
    middleware: [{ name: "analytics", load: async () => ({ default: log("analytics") }) }],
    paths: {
      server: [],
      public: [],
      proxy: [],
      redirect: [],
      rules: { "/admin/**": { appLayout: "wide" } },
    },
    features: { routeRules: { matchAppRule } },
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void trees.push(ctx.tree.components.map((entry) => `${entry.id}=${entry.component}`)) },
  })
  await navigator.navigate("/plain")
  await navigator.navigate("/admin/x")
  await navigator.navigate("/admin/own")
  await navigator.navigate("/quiet")
  expect(trees).toEqual([
    ["layout:default=D", "plain=plain"],
    ["layout:wide=W", "admin-x=admin-x"],
    ["layout:admin=A", "admin-own=admin-own"],
    ["layout:default=D", "quiet=quiet"],
  ])
  expect(calls).toEqual([
    "analytics /plain",
    "analytics /admin/x",
    "analytics /admin/own",
    "audit /admin/own",
    "analytics /quiet",
  ])
})

test("a navigation keeps the app root outside the layout", async () => {
  const trees: unknown[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("plain", "/plain"),
      { ...page("bare", "/bare"), component: async () => ({ default: "bare", meta: { layout: false } }) },
    ],
    layouts: { default: async () => ({ default: "D" }) },
    appRoot: async () => ({ default: "R" }),
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void trees.push(ctx.tree.components.map((entry) => `${entry.id}=${entry.component}`)) },
  })
  await navigator.navigate("/plain")
  await navigator.navigate("/bare")
  expect(trees).toEqual([
    ["app:root=R", "layout:default=D", "plain=plain"],
    ["app:root=R", "bare=bare"],
  ])
})

test("client middleware runs before the data fetch; a redirect navigates to its target", async () => {
  const seen: Array<[string, string | undefined]> = []
  const requests: string[] = []
  const updates: string[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("login", "/login"),
      {
        ...page("fast", "/fast", true),
        component: async () => ({
          default: "fast",
          meta: {
            middleware: [
              (to, from) => {
                seen.push([to.path, from?.path])
                return redirect("/login")
              },
            ],
          },
        }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void updates.push(ctx.route.path) },
    fetch: async (input) => {
      requests.push(input)
      return routesAnswer({})
    },
  })
  await navigator.navigate("/")
  await navigator.navigate("/fast")
  expect(seen).toEqual([["/fast", "/"]])
  expect(requests).toEqual([])
  expect(updates).toEqual(["/", "/login"])
})

test("a client navigation runs app/pages/_meta.ts [root], then a folder config's [c], then the page's [a, b]", async () => {
  const calls: string[] = []
  const log = (name: string) => (to: { path: string }) => void calls.push(`${name} ${to.path}`)
  const [top, c, a, b] = ["root", "c", "a", "b"].map(log)
  const rootConfig = async () => ({ meta: { middleware: [top!] } })
  navigator = makeNavigator({
    root,
    routes: [
      { ...page("index", "/"), folderConfig: [rootConfig] },
      {
        ...page("order", "/order"),
        component: async () => ({ default: "order", meta: { middleware: [a!, b!] } }),
        folderConfig: [rootConfig, async () => ({ meta: { middleware: c! } })],
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update() {} },
    fetch: async () => routesAnswer({}),
  })
  await navigator.navigate("/")
  calls.length = 0
  await navigator.navigate("/order")
  await navigator.navigate("/")
  expect(calls).toEqual(["root /order", "c /order", "a /order", "b /order", "root /"])
})

describe("the repaint before a click navigation", () => {
  let frames: Array<() => void> = []
  const holdFrames = () => {
    frames = []
    ;(globalThis as { requestAnimationFrame: unknown }).requestAnimationFrame = (fn: () => void) => void frames.push(fn)
  }
  const settle = async () => {
    for (let round = 0; round < 12; round++) {
      for (const frame of frames.splice(0)) frame()
      await Bun.sleep(1)
    }
  }
  const repaintSetup = (navigation?: { repaint?: boolean }, app = testApp()) => {
    const calls: string[] = []
    navigator = makeNavigator({
      app,
      root,
      routes: [
        page("index", "/"),
        page("plain", "/plain"),
        {
          ...page("fast", "/fast"),
          component: async () => ({
            default: "fast",
            meta: { middleware: [(to) => void calls.push(to.path)] },
          }),
        },
      ],
      baseURL: "/",
      payload: {},
      adapter: { update() {} },
      fetch: async () => routesAnswer({}),
      ...(navigation ? { navigation } : {}),
    })
    return { calls, navigator }
  }
  const click = (href: string, attributes: Record<string, string> = {}) => {
    const all: Record<string, string> = { href, ...attributes }
    const target = {
      getAttribute: (name: string) => all[name] ?? null,
      hasAttribute: (name: string) => Object.hasOwn(all, name),
    }
    for (const fn of documentListeners.get("click") ?? [])
      fn({ target: { closest: () => target }, button: 0, defaultPrevented: false, preventDefault() {} } as never)
  }
  /** Runs the microtasks queued by now and those they queue, and no task. */
  const microtasks = async () => {
    for (let turn = 0; turn < 500; turn++) await Promise.resolve()
  }
  beforeEach(() => {
    Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
    holdFrames()
  })
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).HTMLAnchorElement
  })

  test("the first middleware call of a click comes after the frame and the task after it", async () => {
    const { calls } = repaintSetup()
    click("/fast")
    await Bun.sleep(5)
    expect(calls).toEqual([])
    for (const frame of frames.splice(0)) frame()
    await Promise.resolve()
    expect(calls).toEqual([])
    await until(() => calls.length > 0)
    expect(calls).toEqual(["/fast"])
    await settle()
  })

  test("a click that only drops the hash of the page on screen schedules no repaint frame, a click to another page schedules one", async () => {
    const { navigator } = repaintSetup()
    const first = navigator.navigate("/plain#a")
    await settle()
    await first
    expect(location.href).toBe("http://localhost/plain#a")
    const before = frames.length
    click("/plain")
    expect(frames).toHaveLength(before)
    await settle()
    click("/fast")
    expect(frames).toHaveLength(before + 1)
    await settle()
  })

  test("a click without requestAnimationFrame starts at once and the navigation still ends", async () => {
    delete (globalThis as Record<string, unknown>).requestAnimationFrame
    const { calls, navigator } = repaintSetup()
    click("/fast")
    await until(() => calls.length > 0 && navigator.get().state === "idle")
    expect(calls).toEqual(["/fast"])
    expect(navigator.get().state).toBe("idle")
  })

  test("repaint: false starts the click at once", async () => {
    const { calls } = repaintSetup({ repaint: false })
    click("/fast")
    await until(() => calls.length > 0)
    expect(calls).toEqual(["/fast"])
    await settle()
  })

  test("navigate() from code does not wait for a frame", async () => {
    const { calls, navigator } = repaintSetup()
    const navigation = navigator.navigate("/fast")
    await until(() => calls.length > 0)
    expect(calls).toEqual(["/fast"])
    await settle()
    await navigation
  })

  test("a newer click during the wait replaces the older one, which never starts", async () => {
    const { calls } = repaintSetup()
    click("/fast")
    click("/plain")
    await settle()
    await until(() => location.href === "http://localhost/plain")
    expect(calls).toEqual([])
    expect(location.href).toBe("http://localhost/plain")
  })

  test("a navigator destroyed during the wait starts nothing", async () => {
    const { calls, navigator } = repaintSetup()
    click("/fast")
    navigator.destroy()
    await settle()
    expect(calls).toEqual([])
    expect(location.href).toBe("http://localhost/")
  })

  describe("a click whose page is held", () => {
    beforeEach(() => holdChunks(true))
    afterEach(() => holdChunks(false))

    /** A navigator whose `/fast` page was shown once, so its chunk is held, with the page `/` on screen again. */
    const heldSetup = async (navigation?: { repaint?: boolean }) => {
      const app = testApp()
      const started: Array<{ path: string; frames: number }> = []
      app.hooks!.hook("page:beforeNavigate", ({ to }) => void started.push({ path: to!.path, frames: frames.length }))
      const { calls, navigator } = repaintSetup(navigation, app)
      const shown = navigator.navigate("/fast")
      await settle()
      await shown
      const back = navigator.navigate("/")
      await settle()
      await back
      calls.length = 0
      started.length = 0
      return { calls, started, navigator }
    }

    test("starts in the task after the click, with no frame", async () => {
      const { calls, started } = await heldSetup()
      const frameCount = frames.length
      click("/fast")
      await microtasks()
      expect(started).toEqual([])
      await until(() => started.length > 0)
      expect(started).toEqual([{ path: "/fast", frames: frameCount }])
      await until(() => calls.length > 0)
      expect(calls).toEqual(["/fast"])
      await settle()
      expect(location.href).toBe("http://localhost/fast")
    })

    test("two quick clicks start only the second", async () => {
      const { started } = await heldSetup()
      click("/fast")
      click("/fast")
      await settle()
      expect(started.map((entry) => entry.path)).toEqual(["/fast"])
    })

    test("a navigation that starts before the task drops the click", async () => {
      const { started, navigator } = await heldSetup()
      click("/fast")
      const other = navigator.navigate("/plain")
      await settle()
      await other
      expect(started.map((entry) => entry.path)).toEqual(["/plain"])
      expect(location.href).toBe("http://localhost/plain")
    })

    test("a refresh before the task does not drop the click", async () => {
      const { started, navigator } = await heldSetup()
      click("/fast")
      void navigator.refresh()
      await settle()
      expect(started.map((entry) => entry.path)).toEqual(["/fast"])
      expect(location.href).toBe("http://localhost/fast")
    })

    test("a pop back to the page on screen before the task drops the click", async () => {
      const { started } = await heldSetup()
      click("/fast")
      pop("/", entry())
      await settle()
      expect(started).toEqual([])
      expect(location.href).toBe("http://localhost/")
    })

    test("a popstate that arrives before the task drops the click", async () => {
      const { started, navigator } = await heldSetup()
      const away = navigator.navigate("/plain")
      await settle()
      await away
      const back = entry()
      started.length = 0
      click("/fast")
      pop("/", back)
      await settle()
      expect(started.map((entry) => entry.path)).toEqual(["/"])
      expect(location.href).toBe("http://localhost/")
    })

    test("a navigator destroyed before the task starts nothing", async () => {
      const { started, navigator } = await heldSetup()
      click("/fast")
      navigator.destroy()
      await settle()
      expect(started).toEqual([])
    })

    test("a click to a page whose chunk is not held still waits for the frame", async () => {
      const { started } = await heldSetup()
      const frameCount = frames.length
      click("/plain")
      await microtasks()
      expect(started).toEqual([])
      expect(frames).toHaveLength(frameCount + 1)
      await settle()
      await until(() => started.length > 0)
      expect(started.map((entry) => entry.path)).toEqual(["/plain"])
    })

    test("repaint: false starts a held and a waiting click at once", async () => {
      const { started } = await heldSetup({ repaint: false })
      const frameCount = frames.length
      click("/fast")
      await microtasks()
      expect(started).toEqual([{ path: "/fast", frames: frameCount }])
      await settle()
      started.length = 0
      click("/plain")
      await microtasks()
      expect(started.map((entry) => entry.path)).toEqual(["/plain"])
      await settle()
    })

    test("a held click ends an older click that waits for its frame", async () => {
      const { started, calls } = await heldSetup()
      click("/plain")
      click("/fast")
      await settle()
      await until(() => location.href === "http://localhost/fast" && calls.length > 0)
      await settle()
      expect(started.map((entry) => entry.path)).toEqual(["/fast"])
      expect(location.href).toBe("http://localhost/fast")
    })

    test("a held click on a link with data-hamur-reload is left to the browser", async () => {
      const { started } = await heldSetup()
      const frameCount = frames.length
      click("/fast", { "data-hamur-reload": "" })
      await settle()
      expect(started).toEqual([])
      expect(frames.length).toBe(frameCount)
      expect(location.href).toBe("http://localhost/")
    })

    test("a click on a page whose data a prefetch holds starts in the next task and sends no request", async () => {
      const requests: string[] = []
      const app = testApp()
      const started: Array<{ path: string; frames: number }> = []
      app.hooks!.hook("page:beforeNavigate", ({ to }) => void started.push({ path: to!.path, frames: frames.length }))
      navigator = makeNavigator({
        app,
        root,
        routes: [page("index", "/"), page("docs", "/docs", true)],
        baseURL: "/",
        payload: {},
        adapter: { update() {} },
        fetch: async (input) => (requests.push(input), routesAnswer({ docs: { title: "Docs" } })),
      })
      const result = await navigator.prefetch("/docs")
      expect(result).toEqual({ type: "loaded", data: { docs: { title: "Docs" } } })
      expect(requests).toEqual(["/docs"])
      const frameCount = frames.length
      click("/docs")
      await microtasks()
      expect(started).toEqual([])
      await until(() => started.length > 0)
      expect(started).toEqual([{ path: "/docs", frames: frameCount }])
      await settle()
      await until(() => navigator!.get().state === "idle" && location.href === "http://localhost/docs")
      expect(requests).toEqual(["/docs"])
      expect(navigator.get().state).toBe("idle")
    })

    const prefetchedDocs = async () => {
      const requests: string[] = []
      const app = testApp()
      const started: string[] = []
      app.hooks!.hook("page:beforeNavigate", ({ to }) => void started.push(to!.path))
      navigator = makeNavigator({
        app,
        root,
        routes: [page("index", "/"), page("docs", "/docs", true), page("other", "/other")],
        baseURL: "/",
        payload: {},
        adapter: { update() {} },
        fetch: async (input) => (requests.push(input), routesAnswer({ docs: { title: "Docs" } })),
      })
      await navigator.prefetch("/docs")
      requests.length = 0
      return { requests, started, navigator }
    }

    test("two quick clicks on the page a prefetch holds keep it: the loader runs once and the page starts once", async () => {
      const { requests, started } = await prefetchedDocs()
      click("/docs")
      click("/docs")
      await settle()
      await until(() => location.href === "http://localhost/docs")
      expect(started).toEqual(["/docs"])
      expect(requests).toEqual([])
    })

    test("a click on another page after a held click drops the held page's prefetch", async () => {
      const { requests, started, navigator } = await prefetchedDocs()
      click("/docs")
      click("/other")
      await settle()
      await until(() => location.href === "http://localhost/other")
      expect(started).toEqual(["/other"])
      const shown = navigator.navigate("/docs")
      await settle()
      await shown
      expect(requests).toEqual(["/docs"])
    })
  })
})

test("a folder config's middleware keeps the whole query in the key of a shared load, as a page's own does", async () => {
  const pass = () => undefined
  const cases: Array<[string, LazyRoute["folderConfig"], PageMeta | undefined, number]> = [
    ["folder middleware", [async () => ({ meta: { middleware: [pass] } })], undefined, 2],
    ["page middleware", undefined, { middleware: [pass] }, 2],
    ["no middleware", [async () => ({ meta: { layout: false } })], undefined, 1],
  ]
  for (const [label, folderConfig, meta, expected] of cases) {
    let runs = 0
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        {
          ...page("posts", "/posts", true),
          searchKeys: ["page"],
          sharedLoader: async () => ({ load: () => (runs++, {}) }),
          component: async () => ({ default: "posts", ...(meta ? { meta } : {}) }),
          ...(folderConfig ? { folderConfig } : {}),
        },
      ],
      baseURL: "/",
      payload: {},
      adapter: { update() {} },
    })
    await navigator.navigate("/")
    await navigator.prefetch("/posts?page=2&other=x")
    await navigator.navigate("/posts?page=2&other=y")
    expect(runs, label).toBe(expected)
    navigator.destroy()
  }
})

test("a module's middleware keeps the whole query in the key of a shared load", async () => {
  for (const [label, middleware, expected] of [
    ["module middleware", [{ name: "pass", load: async () => ({ default: () => undefined }) }], 2],
    ["none", [], 1],
  ] as const) {
    let runs = 0
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        {
          ...page("posts", "/posts", true),
          searchKeys: ["page"],
          sharedLoader: async () => ({ load: () => (runs++, {}) }),
          component: async () => ({ default: "posts" }),
        },
      ],
      middleware: [...middleware],
      baseURL: "/",
      payload: {},
      adapter: { update() {} },
    })
    await navigator.navigate("/")
    await navigator.prefetch("/posts?page=2&other=x")
    await navigator.navigate("/posts?page=2&other=y")
    expect(runs, label).toBe(expected)
    navigator.destroy()
  }
})

test("a page with no load file: a route middleware that awaits a check redirects on a client navigation, and the page never commits", async () => {
  const updates: string[] = []
  let checks = 0
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("login", "/login"),
      {
        ...page("safe", "/safe"),
        component: async () => ({
          default: "safe",
          meta: {
            middleware: [
              async () => {
                checks++
                await Promise.resolve()
                return redirect("/login")
              },
            ],
          },
        }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void updates.push(ctx.route.path) },
    fetch: async () => routesAnswer({}),
  })
  await navigator.navigate("/")
  await navigator.navigate("/safe")
  expect(checks).toBe(1)
  expect(updates).toEqual(["/", "/login"])
})

test("a client middleware redirect to a named route navigates to its URL under baseURL; an unknown name shows the error page", async () => {
  const original = console.error
  console.error = () => {}
  try {
    for (const [baseURL, prefix] of [
      ["/", ""],
      ["/docs/", "/docs"],
    ] as const) {
      const updates: Array<{ route: string; path: string; error?: unknown }> = []
      const make = (location: unknown) => async () => ({
        default: "guarded",
        meta: { middleware: [() => redirect(location as never)] },
      })
      navigator = makeNavigator({
        root,
        routes: [
          page("index", "/"),
          { ...page("blog", "/blog"), children: [page("blog-slug", "/blog/:slug")] },
          {
            ...page("guarded", "/guarded"),
            component: make({ name: "blog-slug", params: { slug: "x" }, query: { a: "1" } }),
          },
          { ...page("lost", "/lost"), component: make({ name: "nope" }) },
        ],
        errorPage: "E",
        baseURL,
        payload: {},
        adapter: {
          update: (ctx) => void updates.push({ route: ctx.route.name, path: ctx.route.path, error: ctx.payload.error }),
        },
        fetch: async () => routesAnswer({}),
      })
      await navigator.navigate(`${prefix}/guarded`)
      expect(updates).toEqual([{ route: "blog-slug", path: "/blog/x", error: undefined }])
      expect(location.href).toBe(`http://localhost${prefix}/blog/x?a=1`)
      await navigator.navigate(`${prefix}/lost`)
      expect(updates[1]).toMatchObject({ route: "error", error: { status: 500 } })
      navigator.destroy()
    }
  } finally {
    console.error = original
  }
})

test("a client middleware redirect to a string app path navigates under baseURL once", async () => {
  for (const [baseURL, prefix] of [
    ["/", ""],
    ["/docs/", "/docs"],
  ] as const) {
    const updates: string[] = []
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        page("login", "/login"),
        {
          ...page("guarded", "/guarded"),
          component: async () => ({ default: "guarded", meta: { middleware: [() => redirect("/login?a=1")] } }),
        },
      ],
      baseURL,
      payload: {},
      adapter: { update: (ctx) => void updates.push(ctx.route.path) },
      fetch: async () => routesAnswer({}),
    })
    await navigator.navigate(`${prefix}/guarded`)
    expect(updates).toEqual(["/login"])
    expect(location.href).toBe(`http://localhost${prefix}/login?a=1`)
    navigator.destroy()
  }
})

function errorSetup(respond: () => Response = () => routesAnswer({})) {
  const updates: Array<{ route: string; ids: string[]; error?: unknown; props?: Record<string, unknown> }> = []
  const app = testApp()
  const errors: unknown[] = []
  app.hooks!.hook("page:error", (error) => void errors.push(error))
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("fast", "/fast", true),
      {
        ...page("guarded", "/guarded"),
        component: async () => ({
          default: "guarded",
          meta: {
            middleware: [
              () => {
                throw createError({ status: 403, message: "no" })
              },
            ],
          },
        }),
      },
    ],
    errorPage: "E",
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) =>
        void updates.push({
          route: ctx.route.name,
          ids: ctx.tree.components.map((entry) => entry.id),
          error: ctx.payload.error,
          props: ctx.tree.components[0]!.props,
        }),
    },
    fetch: async () => respond(),
  })
  return { updates, app, errors, navigator }
}

test("a failing loader on navigation shows the error page at the target URL", async () => {
  const original = console.error
  console.error = () => {}
  try {
    const { updates, app, errors, navigator } = errorSetup(() =>
      jsonResponse({ routes: { fast: { error: createError({ status: 418, message: "teapot" }) } } }),
    )
    await navigator.navigate("/fast")
    expect(updates).toEqual([
      {
        route: "error",
        ids: ["error"],
        error: { url: "/fast", route: "fast", status: 418, message: "teapot" },
        props: expect.objectContaining({ error: { url: "/fast", route: "fast", status: 418, message: "teapot" } }),
      },
    ])
    expect(location.href).toBe("http://localhost/fast")
    expect(app.error!.get()).toEqual({ url: "/fast", route: "fast", status: 418, message: "teapot" })
    expect((errors[0] as { status: number }).status).toBe(418)
    expect(assigned).toEqual([])
    await navigator.navigate("/")
    expect(app.error!.get()).toBeUndefined()
    expect(updates.at(-1)!.route).toBe("index")
  } finally {
    console.error = original
  }
})

test("a loader's error on navigation reaches useError() with the target route's name and its data", async () => {
  const original = console.error
  console.error = () => {}
  try {
    const { updates, app, navigator } = errorSetup(() =>
      jsonResponse({ routes: { fast: { error: createError({ status: 404, message: "gone", data: { slug: "a" } }) } } }),
    )
    await navigator.navigate("/fast")
    const shown = { url: "/fast", route: "fast", status: 404, message: "gone", data: { slug: "a" } }
    expect(app.error!.get()).toEqual(shown)
    expect(updates.at(-1)!.props).toEqual(expect.objectContaining({ error: shown }))
  } finally {
    console.error = original
  }
})

test("the error page sets the server's title below the app head, and the next page's title comes back", async () => {
  const noElement = {
    getAttribute: () => null,
    setAttribute() {},
    removeAttribute() {},
    remove() {},
    append() {},
    querySelectorAll: () => [],
    getAttributeNames: () => [],
  }
  const headDocument = {
    title: "Home",
    head: noElement,
    documentElement: noElement,
    body: null,
    createElement: () => noElement,
  } as unknown as HeadDocument
  const head = createHead({ document: headDocument })
  head.push({ titleTemplate: "%s | Shop" })
  const app = testApp({ head })
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), page("product", "/product", true)],
    errorPage: "E",
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) => {
        if (ctx.route.name === "index") head.push({ title: "Home" })
        head.apply()
      },
    },
    fetch: async () =>
      jsonResponse({ routes: { product: { error: createError({ status: 404, message: "No such product" }) } } }),
  })
  setErrorStore(app.error)
  const original = console.error
  console.error = () => {}
  try {
    await navigator.navigate("/product")
    expect(headDocument.title).toBe("404 No such product | Shop")
    await clearError({ redirect: "/" })
    expect(headDocument.title).toBe("Home | Shop")
  } finally {
    console.error = original
    setErrorStore(undefined)
  }
})

test("a middleware error shows the error page", async () => {
  const original = console.error
  console.error = () => {}
  try {
    const { updates, navigator } = errorSetup()
    await navigator.navigate("/guarded")
    expect(updates.map((update) => [update.route, update.error])).toEqual([
      ["error", { url: "/guarded", route: "guarded", status: 403, message: "no" }],
    ])
  } finally {
    console.error = original
  }
})

test("showError renders the error page without changing the URL; clearError({ redirect }) navigates", async () => {
  const { updates, app } = errorSetup()
  setErrorStore(app.error)
  try {
    showError(createError({ status: 409, message: "conflict" }))
    expect(location.href).toBe("http://localhost/")
    expect(updates.map((update) => [update.route, update.error])).toEqual([
      ["error", { url: "/", route: "index", status: 409, message: "conflict" }],
    ])
    const seen: unknown[] = []
    app.error!.subscribe(() => seen.push([app.error!.get(), updates.at(-1)!.route]))
    await clearError({ redirect: "/fast" })
    expect(seen).toEqual([[undefined, "fast"]])
    expect(location.href).toBe("http://localhost/fast")
    expect(updates.at(-1)!.route).toBe("fast")
  } finally {
    setErrorStore(undefined)
  }
})

test("without a client store showError throws for the server error path and clearError does nothing", async () => {
  expect(() => showError(createError({ status: 401 }))).toThrow("Unauthorized")
  expect(clearError()).resolves.toBeUndefined()
})

test("a navigation calls page:start before the update and page:finish after it, with the resolved route", async () => {
  const calls: string[] = []
  const marker = createHead()
  const app = testApp({ head: marker })
  app.hooks!.hook("page:start", (route) => void calls.push(`start:${route.name}`))
  app.hooks!.hook("page:finish", (route) => void calls.push(`finish:${route.name}`))
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) => {
        calls.push(`update:${ctx.route.name}`)
        expect(ctx.head).toBe(app.head!)
      },
    },
  })
  await navigator.navigate("/plain")
  expect(calls).toEqual(["start:plain", "update:plain", "finish:plain"])
})

function paintingSetup(update: (ctx: { route: { name: string } }) => void | Promise<void>, errorPage?: unknown) {
  const calls: string[] = []
  const announced: Array<{ textContent: string }> = []
  const doc = document as unknown as { createElement: () => object }
  const create = doc.createElement
  doc.createElement = () => {
    const region = create() as { textContent: string }
    announced.push(region)
    return region
  }
  const app = testApp()
  app.hooks!.hook("page:finish", (route) => void calls.push(`finish:${route.name}`))
  navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app, errorPage, adapter: { update } })
  return { calls, announced, navigator }
}

test("a navigation waits for the promise update returns before page:finish, the scroll, the announcement and idle", async () => {
  let paint = () => {}
  const { calls, announced, navigator } = paintingSetup((ctx) => {
    calls.push(`update:${ctx.route.name}`)
    return new Promise<void>((resolve) => (paint = () => setTimeout(resolve, 100)))
  })
  const done = navigator.navigate("/plain")
  await until(() => calls.length >= 1)
  paint()
  await Bun.sleep(50)
  expect(calls).toEqual(["update:plain"])
  expect(navigator.get().state).toBe("loading")
  expect(scrolled).toEqual([])
  expect(announced).toEqual([])
  await done
  expect(calls).toEqual(["update:plain", "finish:plain"])
  expect(scrolled).toEqual([[0, 0]])
  expect(navigator.get().state).toBe("idle")
  await until(() => announced.at(-1)?.textContent === "/plain")
  expect(announced.map((region) => region.textContent)).toEqual(["/plain"])
})

test("a newer navigation made while update's promise is pending stops the older one after its await", async () => {
  const paints: Array<() => void> = []
  const { calls, navigator } = paintingSetup((ctx) => {
    calls.push(`update:${ctx.route.name}`)
    return new Promise<void>((resolve) => void paints.push(resolve))
  })
  const first = navigator.navigate("/plain")
  await until(() => calls.length >= 1)
  const second = navigator.navigate("/login")
  await until(() => calls.length >= 2)
  paints[0]!()
  await first
  expect(calls).toEqual(["update:plain", "update:login"])
  expect(navigator.get().state).toBe("loading")
  paints[1]!()
  await second
  expect(calls).toEqual(["update:plain", "update:login", "finish:login"])
  expect(scrolled).toEqual([[0, 0]])
  expect(navigator.get().state).toBe("idle")
})

test("a scroll while a popped page is still painting is not saved as that entry's position", async () => {
  const paints: Array<() => void> = []
  const { navigator } = paintingSetup((ctx) =>
    ctx.route.name === "plain" ? new Promise<void>((resolve) => void paints.push(resolve)) : undefined,
  )
  const first = navigator.navigate("/plain")
  await until(() => paints.length === 1)
  paints.shift()!()
  await first
  const plainEntry = entry()
  await userScroll(900)
  await navigator.navigate("/login")
  await userScroll(0)
  pop("/plain", plainEntry)
  await until(() => paints.length === 1)
  await userScroll(0)
  paints.shift()!()
  await until(() => scrolled.at(-1)?.[1] === 900)
  expect(scrolled.at(-1)).toEqual([0, 900])
})

test("Back while the new page is still painting renders the page it goes back to", async () => {
  const paints: Array<() => void> = []
  const { calls, navigator } = paintingSetup((ctx) => {
    calls.push(`update:${ctx.route.name}`)
    return ctx.route.name === "plain" ? new Promise<void>((resolve) => void paints.push(resolve)) : undefined
  })
  const home = entry()
  const pending = navigator.navigate("/plain")
  await until(() => calls.length >= 1)
  pop("/", home)
  await until(() => calls.length >= 2)
  paints[0]!()
  await pending
  expect(calls).toEqual(["update:plain", "update:index", "finish:index"])
  expect(location.href).toBe("http://localhost/")
})

test("a hash link to the previous page while the new page is still painting loads that page", async () => {
  const paints: Array<() => void> = []
  const { calls, navigator } = paintingSetup((ctx) => {
    calls.push(`update:${ctx.route.name}`)
    return ctx.route.name === "plain" ? new Promise<void>((resolve) => void paints.push(resolve)) : undefined
  })
  const pending = navigator.navigate("/plain")
  await until(() => calls.length >= 1)
  await navigator.navigate("/#x")
  paints[0]!()
  await pending
  expect(calls).toEqual(["update:plain", "update:index", "finish:index"])
  expect(location.href).toBe("http://localhost/#x")
})

test("a rejected update promise shows the error page", async () => {
  const reported: unknown[] = []
  const originalReport = g.reportError
  g.reportError = (error) => void reported.push(error)
  try {
    const { calls, navigator } = paintingSetup((ctx) => {
      calls.push(`update:${ctx.route.name}`)
      return ctx.route.name === "error" ? undefined : Promise.reject(new Error("paint failed"))
    }, "E")
    await navigator.navigate("/plain")
    expect(calls).toEqual(["update:plain", "update:error"])
    expect(reported).toEqual([new Error("paint failed")])
    expect(assigned).toEqual([])
    expect(navigator.get().state).toBe("idle")
  } finally {
    g.reportError = originalReport
  }
})

test("a redirect that comes back to a URL of the same navigation shows a loop error instead of navigating again", async () => {
  const original = console.error
  console.error = () => {}
  try {
    let runs = 0
    const bounce = (to: string) => async () => ({ default: to, meta: { middleware: [() => (runs++, redirect(to))] } })
    const updates: Array<{ route: string; message?: unknown }> = []
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        { ...page("a", "/a"), component: bounce("/b") },
        { ...page("b", "/b"), component: bounce("/a") },
        { ...page("self", "/self"), component: bounce("/self") },
      ],
      errorPage: "E",
      baseURL: "/",
      payload: {},
      adapter: {
        update: (ctx) =>
          void updates.push({
            route: ctx.route.name,
            message: (ctx.payload.error as { message?: string } | undefined)?.message,
          }),
      },
    })
    await navigator.navigate("/a")
    expect(runs).toBe(2)
    expect(updates).toEqual([{ route: "error", message: 'Redirect loop: "/a" was reached twice in one navigation' }])
    await navigator.navigate("/self")
    expect(runs).toBe(3)
    expect(updates[1]).toEqual({
      route: "error",
      message: 'Redirect loop: "/self" was reached twice in one navigation',
    })
  } finally {
    console.error = original
  }
})

test("a navigation that took a prefetched shared load aborts that load's signal when it is superseded", async () => {
  let seen: AbortSignal | undefined
  let runs = 0
  let release = () => {}
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("about", "/about"),
      {
        ...page("slow", "/slow"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: (context) => {
            const { signal } = context as unknown as { signal: AbortSignal }
            runs++
            seen = signal
            return new Promise((done) => {
              release = () => done({})
              signal.addEventListener("abort", () => done({}), { once: true })
            })
          },
        }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: () => {} },
    fetch: async () => routesAnswer({}),
  })
  await navigator.navigate("/")
  void navigator.prefetch("/slow")
  while (!seen) await Bun.sleep(1)
  const slow = navigator.navigate("/slow")
  await Bun.sleep(5)
  expect(seen.aborted).toBe(false)
  await navigator.navigate("/about")
  expect(seen.aborted).toBe(true)
  release()
  await slow
  expect(runs).toBe(1)
})

test("a navigation superseded before it reaches a prefetched shared load aborts it, and the next one reads again", async () => {
  const signals: AbortSignal[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("about", "/about"),
      {
        ...page("slow", "/slow"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: (context) => {
            const { signal } = context as unknown as { signal: AbortSignal }
            signals.push(signal)
            return new Promise((done) => signal.addEventListener("abort", () => done({}), { once: true }))
          },
        }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: () => {} },
    fetch: async () => routesAnswer({}),
  })
  await navigator.navigate("/")
  void navigator.prefetch("/slow")
  while (!signals.length) await Bun.sleep(1)
  void navigator.navigate("/slow")
  await navigator.navigate("/about")
  expect(signals[0]!.aborted).toBe(true)
  void navigator.navigate("/slow")
  while (signals.length < 2) await Bun.sleep(1)
  expect(signals[1]!.aborted).toBe(false)
  await navigator.navigate("/about")
  expect(signals[1]!.aborted).toBe(true)
})

test("a hover with no navigation keeps its shared load running when another navigation ends", async () => {
  let seen: AbortSignal | undefined
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("about", "/about"),
      {
        ...page("slow", "/slow"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: (context) => {
            seen = (context as unknown as { signal: AbortSignal }).signal
            return new Promise(() => {})
          },
        }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: () => {} },
    fetch: async () => routesAnswer({}),
  })
  await navigator.navigate("/")
  void navigator.prefetch("/slow")
  while (!seen) await Bun.sleep(1)
  await navigator.navigate("/about")
  expect(seen.aborted).toBe(false)
})

describe("a navigation that settled no longer holds a hover on its target", () => {
  const hoverAfter = async (first: () => unknown) => {
    let runs = 0
    let seen: AbortSignal | undefined
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        page("login", "/login"),
        page("x", "/x"),
        {
          ...page("slow", "/slow"),
          hasLoader: true,
          sharedLoader: async () => ({
            load: (context) => {
              if (++runs === 1) return first()
              seen = (context as unknown as { signal: AbortSignal }).signal
              return new Promise(() => {})
            },
          }),
        },
      ],
      baseURL: "/",
      payload: {},
      adapter: { update: () => {} },
      fetch: async () => routesAnswer({}),
    })
    await navigator.navigate("/")
    await navigator.navigate("/slow")
    void navigator.prefetch("/slow")
    while (!seen) await Bun.sleep(1)
    await navigator.navigate("/x")
    expect(seen.aborted).toBe(false)
    expect(runs).toBe(2)
  }

  test("one that redirected", () =>
    hoverAfter(() => {
      throw redirect("/login")
    }))

  test("one that failed", () =>
    hoverAfter(() => {
      throw new Error("no")
    }))
})

test("a prefetch that cannot know the target's layout does not answer a navigation that runs the layout's load", async () => {
  const updates: Array<Record<string, unknown>> = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      {
        ...page("inner", "/inner"),
        hasLoader: true,
        sharedLoader: async () => ({ load: () => "page" }),
        component: async () => ({ default: "inner", meta: { layout: "shell" } }),
      },
    ],
    layouts: { shell: async () => ({ default: "shell" }) },
    layoutLoaders: ["shell"],
    layoutSharedLoaders: { shell: async () => ({ load: () => "layout" }) },
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.payload.data as Record<string, unknown>) },
  })
  await navigator.prefetch("/inner")
  await navigator.navigate("/inner")
  expect(updates.at(-1)).toEqual({ "layout:shell": "layout", inner: "page" })
})

test("a navigation fetches again when the prefetch failed", async () => {
  let calls = 0
  const { updates, requests, navigator } = setup(async () => {
    if (++calls === 1) throw new Error("offline")
    return routesAnswer({ fast: { n: 2 } })
  })
  await navigator.prefetch("/fast")
  await navigator.navigate("/fast")
  expect(requests).toHaveLength(2)
  expect(updates).toEqual([{ route: "fast", data: { fast: { n: 2 } }, path: "/fast" }])
})

const HOSTILE_EXTERNAL = [
  "https://evil.example/x",
  "HTTPS://evil.example",
  "http://localhost:8080/",
  "//evil.example/y",
  "/\\evil.example",
  "\\/evil.example",
  "\\\\evil.example",
  "\\evil.example",
  "///evil.example",
  "\t//evil.example",
  " //evil.example",
  "/\t/evil.example",
  "/\n/evil.example",
  "\x00//evil.example",
]
const HOSTILE_SCHEMES = [
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  "java\tscript:alert(1)",
  " data:text/html,x",
  "vbscript:x",
]

test("navigate and replace reject an external target or another scheme, and navigate nowhere", async () => {
  const { updates, requests, navigator } = setup(async () => routesAnswer({}))
  const before = location.href
  for (const to of HOSTILE_EXTERNAL) {
    await expect(navigator.navigate(to)).rejects.toThrow("leaves the app's origin; pass { external: true } to allow it")
    await expect(navigator.replace(to)).rejects.toThrow(TypeError)
  }
  for (const to of HOSTILE_SCHEMES) {
    for (const external of [false, true]) {
      await expect(navigator.navigate(to, { external })).rejects.toThrow(expect.objectContaining({ status: 400 }))
      await expect(navigator.replace(to, { external })).rejects.toThrow(expect.objectContaining({ status: 400 }))
    }
  }
  expect(assigned).toEqual([])
  expect(requests).toEqual([])
  expect(updates).toEqual([])
  expect(history.length).toBe(1)
  expect(location.href).toBe(before)
})

test('navigate("javascript:alert(1)") rejects with HamurError 400 and history.pushState is not called', async () => {
  const { updates, requests, navigator } = setup(async () => routesAnswer({}))
  let pushed = 0
  const push = history.pushState.bind(history)
  history.pushState = (...args: Parameters<History["pushState"]>) => (pushed++, push(...args))
  await expect(navigator.navigate("javascript:alert(1)")).rejects.toThrow(
    expect.objectContaining({ status: 400, message: 'Link target "javascript:…" blocked by app.linkProtocols' }),
  )
  await expect(navigator.navigate("mailto:a@b.c")).rejects.toThrow("pass { external: true } to allow it")
  expect(pushed).toBe(0)
  expect(assigned).toEqual([])
  expect(requests).toEqual([])
  expect(updates).toEqual([])
  await navigator.navigate("mailto:a@b.c", { external: true })
  expect(assigned).toEqual(["mailto:a@b.c"])
  expect(pushed).toBe(0)
})

test('a loader or middleware redirect("data:text/html,x") shows the error page with 400, not a navigation', async () => {
  const original = console.error
  console.error = () => {}
  try {
    const data = middlewareRedirectSetup(
      () => undefined,
      () => jsonResponse({ redirect: "data:text/html,x" }),
    )
    await data.navigator.navigate("/fast")
    expect(data.updates).toEqual([
      {
        route: "error",
        error: {
          url: "/fast",
          route: "fast",
          status: 400,
          message: 'Link target "data:…" blocked by app.linkProtocols',
          code: "HAMUR_E3015",
        },
      },
    ])
    data.navigator.destroy()
    const middleware = middlewareRedirectSetup(() => redirect("data:text/html,x"))
    await middleware.navigator.navigate("/guarded")
    expect(middleware.updates).toEqual([
      {
        route: "error",
        error: {
          url: "/guarded",
          route: "guarded",
          status: 400,
          message: 'Link target "data:…" blocked by app.linkProtocols',
          code: "HAMUR_E3015",
        },
      },
    ])
    expect(assigned).toEqual([])
  } finally {
    console.error = original
  }
})

test("encoded slashes stay a path on this origin", async () => {
  const { navigator } = setup(async () => routesAnswer({}))
  for (const to of ["/%2F%2Fevil.example", "/%5Cevil.example", "%2F%2Fevil.example"]) await navigator.navigate(to)
  expect(assigned.map((to) => new URL(to).origin)).toEqual(["http://localhost", "http://localhost", "http://localhost"])
})

test("with external: true an external target is a full load, replace uses location.replace", async () => {
  const { updates, navigator } = setup(async () => routesAnswer({}))
  await navigator.navigate("https://evil.example/x", { external: true })
  await navigator.navigate("\\\\evil.example/z", { external: true })
  await navigator.replace("//evil.example/y", { external: true })
  expect(assigned).toEqual(["https://evil.example/x", "http://evil.example/z", "replace http://evil.example/y"])
  expect(updates).toEqual([])
  expect(history.length).toBe(1)
})

test("an absolute URL on the app's own origin is a client navigation", async () => {
  const { updates, navigator } = setup(async () => routesAnswer({}))
  await navigator.navigate("http://localhost/plain")
  expect(assigned).toEqual([])
  expect(updates).toEqual([{ route: "plain", data: {}, path: "/plain" }])
  expect(location.href).toBe("http://localhost/plain")
})

function middlewareRedirectSetup(make: () => unknown, respond: () => Response = () => routesAnswer({})) {
  const updates: Array<{ route: string; error?: unknown }> = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("fast", "/fast", true),
      { ...page("guarded", "/guarded"), component: async () => ({ default: "guarded", meta: { middleware: [make] } }) },
    ],
    errorPage: "E",
    baseURL: "/",
    payload: {},
    app: testApp(),
    adapter: { update: (ctx) => void updates.push({ route: ctx.route.name, error: ctx.payload.error }) },
    fetch: async () => respond(),
  })
  return { updates, navigator }
}

test("a client middleware redirect to another origin shows the error page with 500 unless it is external", async () => {
  const original = console.error
  console.error = () => {}
  try {
    for (const to of HOSTILE_EXTERNAL) {
      assigned = []
      const { updates, navigator } = middlewareRedirectSetup(() => redirect(to, { external: true }))
      await navigator.navigate("/guarded")
      expect(assigned).toHaveLength(1)
      expect(new URL(assigned[0]!).origin).not.toBe("http://localhost")
      expect(updates).toEqual([])
      navigator.destroy()
    }
    assigned = []
    const { updates, navigator } = middlewareRedirectSetup(() => redirect("https://evil.example/"))
    await navigator.navigate("/guarded")
    expect(assigned).toEqual([])
    expect(updates).toEqual([
      {
        route: "error",
        error: {
          url: "/guarded",
          route: "guarded",
          status: 500,
          message: "Redirect to another origin needs redirect(to, { external: true })",
        },
      },
    ])
    expect(location.href).toBe("http://localhost/guarded")
  } finally {
    console.error = original
  }
})

test("clear({ redirect }) rejects an external target", async () => {
  const { updates, app } = errorSetup()
  for (const to of ["https://evil.example/", "//evil.example", "/\\evil.example"]) {
    await expect(app.error!.clear({ redirect: to })).rejects.toThrow("leaves the app's origin")
  }
  expect(assigned).toEqual([])
  expect(updates).toEqual([])
})

test("clear({ redirect }) refuses an unsafe scheme without navigating", async () => {
  const { updates, app } = errorSetup()
  await expect(app.error!.clear({ redirect: "javascript:alert(1)" })).rejects.toThrow(
    'Link target "javascript:…" blocked by app.linkProtocols',
  )
  expect(assigned).toEqual([])
  expect(updates).toEqual([])
})

test("a link with a malformed escape becomes a full load, and prefetch ignores it", async () => {
  navigator = makeNavigator({
    root,
    routes: [page("blog-slug", "/blog/:slug")],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: () => {} },
  })
  await navigator.navigate("/blog/%E0%A4%A")
  expect(assigned).toEqual(["http://localhost/blog/%E0%A4%A"])
  await navigator.prefetch("/blog/%E0%A4%A")
})

test("with a root catch-all, navigate to a server route or a public file is location.assign, replace is location.replace, and prefetch ignores it", async () => {
  const updates: string[] = []
  navigator = makeNavigator({
    routes: [page("index", "/"), page("catch", "/**:slug")],
    baseURL: "/",
    root,
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.url.pathname) },
    paths: { server: ["/api/users/:id"], public: ["/robots.txt"], proxy: [], redirect: [] },
  })
  await navigator.navigate("/api/users/7")
  await navigator.navigate("/robots.txt")
  await navigator.replace("/api/users/8")
  await navigator.navigate("/missing")
  expect(assigned).toEqual([
    "http://localhost/api/users/7",
    "http://localhost/robots.txt",
    "replace http://localhost/api/users/8",
  ])
  expect(updates).toEqual(["/missing"])
  await navigator.prefetch("/api/users/7")
})

function rulesSetup(respond: (input: string) => Response) {
  const updates: string[] = []
  const requests: string[] = []
  navigator = makeNavigator({
    routes: [page("index", "/"), page("new-x", "/new/x"), page("catch", "/**:slug")],
    baseURL: "/",
    root,
    errorPage: "E",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.url.pathname) },
    paths: { server: [], public: [], proxy: ["/remote/**"], redirect: ["/old/**"] },
    fetch: async (input) => (requests.push(input), respond(input)),
  })
  return { updates, requests, navigator }
}

test("{ reload: true } is a location.assign of the target and renders nothing", async () => {
  const { updates, navigator } = rulesSetup(() => jsonResponse({ reload: true }))
  await navigator.navigate("/old/z")
  expect(assigned).toEqual(["http://localhost/old/z"])
  expect(updates).toEqual([])
})

test("a data answer that is HTML (a static host without the file) is a location.assign of the target", async () => {
  const { updates, navigator } = setup(
    async () =>
      new Response("<!DOCTYPE html><h1>Not found</h1>", { status: 404, headers: { "content-type": "text/html" } }),
  )
  await navigator.navigate("/fast")
  expect(assigned).toEqual(["http://localhost/fast"])
  expect(updates).toEqual([])
})

function renderFailureSetup(
  throwsOn: (route: string) => boolean,
  respond: (url: string, signal: AbortSignal) => Promise<Response> = async () => routesAnswer({}),
) {
  const updates: string[] = []
  const hooked: unknown[] = []
  const app = testApp()
  app.hooks!.hook("app:error", (error) => void hooked.push(error))
  navigator = makeNavigator({
    root,
    routes,
    errorPage: "E",
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) => {
        if (throwsOn(ctx.route.name)) throw new Error(`${ctx.route.name} broke`)
        updates.push(ctx.route.name)
      },
    },
    fetch: async (input, init) => respond(input, init!.signal!),
  })
  return { updates, hooked, app, navigator }
}

async function quiet(run: () => Promise<void>): Promise<void> {
  const originalError = console.error
  const originalReport = g.reportError
  console.error = () => {}
  g.reportError = () => {}
  try {
    await run()
  } finally {
    console.error = originalError
    g.reportError = originalReport
  }
}

test("a throw from adapter.update shows the error page at the target URL with history committed, and calls app:error", () =>
  quiet(async () => {
    const { updates, hooked, app, navigator } = renderFailureSetup((route) => route === "plain")
    await navigator.navigate("/plain")
    expect(updates).toEqual(["error"])
    expect(location.href).toBe("http://localhost/plain")
    expect(app.error!.get()).toEqual({ url: "/plain", route: "plain", status: 500, message: "plain broke" })
    expect((hooked[0] as Error).message).toBe("plain broke")
    expect(assigned).toEqual([])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("a throw while rendering the error page is a full load of the target", () =>
  quiet(async () => {
    const { updates, navigator } = renderFailureSetup((route) => route === "plain" || route === "error")
    await navigator.navigate("/plain")
    expect(updates).toEqual([])
    expect(assigned).toEqual(["http://localhost/plain"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("showError during the render of a navigation shows the error page, not the page that called it", () =>
  quiet(async () => {
    const painted: string[] = []
    const reported: unknown[] = []
    g.reportError = (error) => void reported.push(error)
    const app = testApp()
    const hooked: unknown[] = []
    app.hooks!.hook("app:error", (error) => void hooked.push(error))
    navigator = makeNavigator({
      root,
      routes,
      errorPage: "E",
      baseURL: "/",
      payload: {},
      app,
      adapter: {
        update: (ctx) => {
          if (ctx.route.name === "plain") showError(createError({ status: 418, message: "Teapot" }))
          painted.push(ctx.route.name)
        },
      },
      fetch: async () => routesAnswer({}),
    })
    setErrorStore(app.error)
    try {
      await navigator.navigate("/plain")
    } finally {
      setErrorStore(undefined)
    }
    expect(painted).toEqual(["error"])
    expect(app.error!.get()).toEqual({ url: "/plain", route: "plain", status: 418, message: "Teapot" })
    expect(location.href).toBe("http://localhost/plain")
    expect(hooked.map((error) => (error as { status: number }).status)).toEqual([418])
    expect(reported).toEqual([])
    expect(assigned).toEqual([])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("a root boundary that swallows the showError throw and reports it later changes nothing", () =>
  quiet(async () => {
    const painted: string[] = []
    const reported: unknown[] = []
    g.reportError = (error) => void reported.push(error)
    const app = testApp()
    const hooked: unknown[] = []
    app.hooks!.hook("app:error", (error) => void hooked.push(error))
    navigator = makeNavigator({
      root,
      routes,
      errorPage: "E",
      baseURL: "/",
      payload: {},
      app,
      adapter: {
        update: (ctx) => {
          if (ctx.route.name === "plain") {
            try {
              showError(createError({ status: 404 }))
            } catch (error) {
              queueMicrotask(() => reportClientError(app, error, { render: true }))
              return
            }
          }
          painted.push(ctx.route.name)
        },
      },
      fetch: async () => routesAnswer({}),
    })
    setErrorStore(app.error)
    try {
      await navigator.navigate("/plain")
      await until(() => painted.length > 0)
    } finally {
      setErrorStore(undefined)
    }
    expect(painted).toEqual(["error"])
    expect(app.error!.get()).toEqual({ url: "/plain", route: "plain", status: 404, message: "Not Found" })
    expect(hooked.map((error) => (error as { status: number }).status)).toEqual([404])
    expect(reported).toEqual([])
    expect(assigned).toEqual([])
  }))

test("a render failure from the adapter's root hook shows the error page; one from the error page itself is a full load", () =>
  quiet(async () => {
    const { updates, app, navigator } = renderFailureSetup(() => false)
    await navigator.navigate("/plain")
    reportClientError(app, new Error("late"), { render: true })
    expect(updates).toEqual(["plain", "error"])
    expect(app.error!.get()).toEqual({ url: "/plain", route: "plain", status: 500, message: "late" })
    expect(assigned).toEqual([])
    reportClientError(app, new Error("error page broke"), { render: true })
    expect(assigned).toEqual(["http://localhost/plain"])
  }))

test("a broken error page on the first URL of the document does not reload", () =>
  quiet(async () => {
    const { app } = renderFailureSetup((route) => route === "error")
    reportClientError(app, new Error("first render broke"), { render: true })
    expect(assigned).toEqual([])
  }))

test("a loader error on a client navigation calls app:error once", () =>
  quiet(async () => {
    const { hooked, navigator } = renderFailureSetup(
      () => false,
      async () => routesAnswer({ fast: { error: createError({ status: 418, message: "teapot" }) } }),
    )
    await navigator.navigate("/fast")
    await Bun.sleep(0)
    expect(hooked.map((error) => (error as Error).message)).toEqual(["teapot"])
  }))

test("showError calls app:error once, and a fatal error reported by an adapter does too", () =>
  quiet(async () => {
    const { hooked, app } = renderFailureSetup(() => false)
    setErrorStore(app.error)
    try {
      showError(createError({ status: 409, message: "conflict" }))
      reportClientError(app, createError({ status: 403, message: "fatal", fatal: true }), { render: false })
    } finally {
      setErrorStore(undefined)
    }
    await Bun.sleep(0)
    expect(hooked.map((error) => (error as Error).message)).toEqual(["conflict", "fatal"])
    expect(app.error!.get()).toEqual({ url: "/", route: "index", status: 403, message: "fatal" })
  }))

test("the navigation state is idle after a success", async () => {
  const { navigator } = renderFailureSetup(() => false)
  await navigator.navigate("/plain")
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
})

test("the navigation state is idle after the error page", () =>
  quiet(async () => {
    const { updates, navigator } = renderFailureSetup(
      () => false,
      async () => routesAnswer({ fast: { error: createError({ status: 418, message: "teapot" }) } }),
    )
    await navigator.navigate("/fast")
    expect(updates).toEqual(["error"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("the navigation state is idle after a full load", () =>
  quiet(async () => {
    const { navigator } = renderFailureSetup(
      () => false,
      async () => {
        throw new TypeError("Failed to fetch")
      },
    )
    setPrerenderedData(true)
    try {
      await navigator.navigate("/fast")
    } finally {
      staticCleanup()
    }
    expect(assigned).toEqual(["http://localhost/fast"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("the navigation state is idle after an abort", async () => {
  const { updates, navigator } = renderFailureSetup(
    () => false,
    (_url, signal) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
  )
  const pending = navigator.navigate("/slow")
  await Bun.sleep(0)
  expect(navigator.get().state).toBe("loading")
  navigator.destroy()
  await pending
  expect(updates).toEqual([])
  expect(assigned).toEqual([])
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
})

function slashSetup(trailingSlash: "ignore" | "redirect" | "always") {
  const paths: string[] = []
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), page("about", "/about")],
    baseURL: "/",
    trailingSlash,
    payload: {},
    adapter: { update: (ctx) => void paths.push(ctx.url.pathname) },
  })
  return paths
}

test("with trailingSlash redirect a navigation to /about/ pushes /about, keeping query and hash", async () => {
  const paths = slashSetup("redirect")
  await navigator!.navigate("/about/?a=1#h")
  expect(paths).toEqual(["/about"])
  expect(location.href).toBe("http://localhost/about?a=1#h")
})

test("with trailingSlash always a navigation to /about pushes /about/, keeping query and hash", async () => {
  const paths = slashSetup("always")
  await navigator!.navigate("/about?a=1#h")
  expect(paths).toEqual(["/about/"])
  expect(location.href).toBe("http://localhost/about/?a=1#h")
})

test("with trailingSlash ignore the slash stays", async () => {
  const paths = slashSetup("ignore")
  await navigator!.navigate("/about/?a=1#h")
  expect(paths).toEqual(["/about/"])
  expect(location.href).toBe("http://localhost/about/?a=1#h")
})

test("prefetch loads the layout chunk after the page chunks and ignores an unknown layout", async () => {
  const calls: string[] = []
  navigator = makeNavigator({
    root,
    routes: [
      { ...page("a", "/a"), component: async () => (calls.push("page:a"), { default: "a", meta: { layout: "x" } }) },
      { ...page("b", "/b"), component: async () => ({ default: "b", meta: { layout: "missing" } }) },
    ],
    layouts: { x: async () => (calls.push("layout:x"), { default: "X" }) },
    baseURL: "/",
    payload: {},
    adapter: { update() {} },
  })
  await navigator.prefetch("/a")
  expect(calls).toEqual(["page:a", "layout:x"])
  await navigator.prefetch("/b")
  expect(calls).toEqual(["page:a", "layout:x"])
})

test("a pop back to the rendered page cancels the pending load of another pop", async () => {
  history.replaceState(null, "", "/slow")
  let release!: (response: Response) => void
  let held = true
  const { updates, requests, navigator } = setup((url) => {
    if (url.includes("slow") && held) {
      held = false
      return new Promise((resolve) => (release = resolve))
    }
    return Promise.resolve(routesAnswer({ slow: "S" }))
  })
  const slowEntry = entry()
  await navigator.navigate("/plain")
  const plainEntry = entry()
  pop("/slow", slowEntry)
  await Bun.sleep(0)
  expect(navigator.get()).toMatchObject({ state: "loading", to: "/slow", type: "popstate" })
  pop("/plain", plainEntry)
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
  release(routesAnswer({ slow: "late" }))
  await Bun.sleep(5)
  expect(requests[0]!.signal.aborted).toBe(true)
  expect(updates.map((u) => u.route)).toEqual(["plain"])
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
  pop("/slow", slowEntry)
  await until(() => updates.length === 2)
  expect(updates.map((u) => u.route)).toEqual(["plain", "slow"])
  expect(location.href).toBe("http://localhost/slow")
})

function guardSetup() {
  const updates: string[] = []
  const requests: string[] = []
  const calls: string[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("plain", "/plain"),
      {
        ...page("guarded", "/guarded", true),
        component: async () => ({ default: "guarded", meta: { middleware: [() => (calls.push("guard"), false)] } }),
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update: (ctx) => void updates.push(ctx.url.pathname) },
    fetch: async (input) => {
      requests.push(input)
      return routesAnswer({})
    },
  })
  return { updates, requests, calls, navigator }
}

test("a middleware returning false cancels a navigation: no history change, no data request, no update", async () => {
  const { updates, requests, calls, navigator } = guardSetup()
  await navigator.navigate("/plain")
  const length = history.length
  await navigator.navigate("/guarded")
  expect(calls).toEqual(["guard"])
  expect(location.href).toBe("http://localhost/plain")
  expect(history.length).toBe(length)
  expect(updates).toEqual(["/plain"])
  expect(requests).toEqual([])
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
})

test("a middleware returning false on back/forward restores the URL with history.go and ignores the popstate that fires", async () => {
  const { updates, navigator } = guardSetup()
  await navigator.navigate("/plain")
  expect(entry().hamurIndex).toBe(1)
  pop("/guarded", { hamurKey: "g", hamurIndex: 3 })
  await until(() => goes.length === 1)
  expect(goes).toEqual([-2])
  pop("/plain", { hamurKey: "p", hamurIndex: 1 })
  await Bun.sleep(5)
  expect(updates).toEqual(["/plain"])
  pop("/", { hamurKey: "i", hamurIndex: 0 })
  await until(() => updates.length === 2)
  expect(updates).toEqual(["/plain", "/"])
})

test("history keys: the first entry is index 0, a push adds one, a replace keeps it", async () => {
  const { navigator } = setup(async () => routesAnswer({}))
  expect(entry().hamurIndex).toBe(0)
  const first = entry().hamurKey
  await navigator.navigate("/plain")
  expect(entry().hamurIndex).toBe(1)
  expect(entry().hamurKey).not.toBe(first)
  const pushed = entry().hamurKey
  await navigator.replace("/login")
  expect(entry().hamurIndex).toBe(1)
  expect(entry().hamurKey).not.toBe(pushed)
})

test("a reloaded document keeps its entry's key and index", () => {
  history.replaceState({ hamurKey: "kept", hamurIndex: 4 }, "", "/plain")
  setup(async () => routesAnswer({}))
  expect(entry()).toEqual({ hamurKey: "kept", hamurIndex: 4 })
})

test("a popstate with state null (a native #hash link) stamps a key and the next index", async () => {
  const { updates, navigator } = setup(async () => routesAnswer({}))
  await navigator.navigate("/plain")
  const plainKey = entry().hamurKey
  pop("/plain#s2", null)
  expect(entry().hamurIndex).toBe(2)
  expect(typeof entry().hamurKey).toBe("string")
  expect(entry().hamurKey).not.toBe(plainKey)
  expect(updates.map((u) => u.route)).toEqual(["plain"])
})

test("back and forward between entries of one page scroll to the saved position, else the top", async () => {
  const { updates, navigator } = setup(async () => routesAnswer({}))
  await navigator.navigate("/plain")
  const plain = entry()
  await userScroll(300)
  pop("/plain#s2", null)
  const hashEntry = entry()
  await userScroll(900)
  scrolled = []
  pop("/plain", plain)
  expect(scrolled).toEqual([[0, 300]])
  pop("/plain#s2", hashEntry)
  expect(scrolled).toEqual([
    [0, 300],
    [0, 900],
  ])
  pop("/plain", { hamurKey: "unknown", hamurIndex: 1 })
  expect(scrolled.at(-1)).toEqual([0, 0])
  await Bun.sleep(1)
  expect(updates.every((u) => u.route === "plain" && u.path === "/plain")).toBe(true)
})

test("beforeunload writes the scroll position into the entry, and a reload scrolls back to it once the app is mounted", async () => {
  ;(globalThis as { scrollY: number }).scrollY = 1500
  setup(async () => routesAnswer({}))
  for (const fn of windowListeners.get("beforeunload") ?? []) fn({} as never)
  expect((history.state as { hamurScroll: unknown }).hamurScroll).toEqual({ x: 0, y: 1500 })
  navigator!.destroy()

  const original = performance.getEntriesByType
  const type = { value: "reload" }
  performance.getEntriesByType = ((name: string) =>
    name === "navigation" ? [{ type: type.value }] : []) as unknown as typeof performance.getEntriesByType
  try {
    scrolled = []
    const app = testApp()
    navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app, adapter: { update() {} } })
    expect(scrolled).toEqual([])
    await app.hooks!.callHook("app:mounted", app as never)
    expect(scrolled).toEqual([[0, 1500]])
    navigator.destroy()

    type.value = "navigate"
    scrolled = []
    const fresh = testApp()
    navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app: fresh, adapter: { update() {} } })
    await fresh.hooks!.callHook("app:mounted", fresh as never)
    expect(scrolled).toEqual([])
  } finally {
    performance.getEntriesByType = original
  }
})

test("a hash-only navigate pushes one entry and loads, renders and hooks nothing", async () => {
  const started: string[] = []
  const middlewareCalls: string[] = []
  const updates: string[] = []
  const requests: string[] = []
  const app = testApp()
  app.hooks!.hook("page:start", (route) => void started.push(route.path))
  navigator = makeNavigator({
    root,
    routes,
    middleware: [
      {
        name: "log",
        load: async () => ({ default: (to: { fullPath: string }) => void middlewareCalls.push(to.fullPath) }),
      },
    ],
    baseURL: "/",
    payload: {},
    app,
    adapter: { update: (ctx) => void updates.push(ctx.url.pathname) },
    fetch: async (input) => {
      requests.push(input)
      return routesAnswer({ fast: "F" })
    },
  })
  await navigator.navigate("/fast")
  const length = history.length
  const index = entry().hamurIndex
  await navigator.navigate("/fast#section")
  expect(location.href).toBe("http://localhost/fast#section")
  expect(history.length).toBe(length + 1)
  expect(entry().hamurIndex).toBe(index + 1)
  expect(requests).toHaveLength(1)
  expect(middlewareCalls).toEqual(["/fast"])
  expect(updates).toEqual(["/fast"])
  expect(started).toEqual(["/fast"])
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
})

class AnchorStub {
  readonly isConnected = true
  constructor(
    readonly path: string,
    readonly mode = "visible",
  ) {}
  getAttribute(name: string) {
    return name === "href" ? this.path : name === "data-hamur-prefetch" ? this.mode : null
  }
  hasAttribute(name: string): boolean {
    return name === "data-hamur-prefetch"
  }
}

const hoverAnchor = class extends AnchorStub {
  override getAttribute(name: string) {
    return name === "data-hamur-prefetch" ? "" : super.getAttribute(name)
  }
}

function prefetchSetup(connection?: object, navigatorOptions: Partial<NavigatorOptions> = {}, mode = "visible") {
  const observed: unknown[] = []
  let observerCallback!: (entries: Array<{ isIntersecting: boolean; target: unknown }>) => void
  const idle: Array<() => void> = []
  const mutationCallbacks: Array<(records: Array<{ target: unknown }>) => void> = []
  const anchors = Array.from({ length: 100 }, (_, i) => new AnchorStub(`/blog/p${i}`, mode))
  const extra: Record<string, unknown> = {
    IntersectionObserver: class {
      constructor(callback: typeof observerCallback) {
        observerCallback = callback
      }
      observe(element: unknown) {
        observed.push(element)
      }
      unobserve() {}
      disconnect() {}
    },
    MutationObserver: class {
      constructor(callback: (records: Array<{ target: unknown }>) => void) {
        mutationCallbacks.push(callback)
      }
      observe() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    },
    requestIdleCallback: (fn: () => void) => void idle.push(fn),
    HTMLAnchorElement: AnchorStub,
    PointerEvent: class {},
    navigator: { connection },
  }
  const restore = Object.keys(extra).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)
  for (const [name, value] of Object.entries(extra))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  ;(document as unknown as { querySelectorAll: () => unknown[] }).querySelectorAll = () => anchors
  let inFlight = 0
  let maxInFlight = 0
  let chunkLoads = 0
  const requests: string[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("plain", "/plain"),
      {
        ...page("post", "/blog/:slug", true),
        component: async () => {
          chunkLoads++
          maxInFlight = Math.max(maxInFlight, ++inFlight)
          await Bun.sleep(2)
          inFlight--
          return { default: "post" }
        },
      },
    ],
    baseURL: "/",
    payload: {},
    adapter: { update() {} },
    fetch: async (input) => {
      requests.push(input)
      return routesAnswer({ post: {} })
    },
    ...navigatorOptions,
  })
  const cleanup = () => {
    navigator?.destroy()
    navigator = undefined
    for (const [name, descriptor] of restore) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete g[name]
    }
  }
  const runIdle = async () => {
    for (let i = 0; i < 200; i++) {
      if (!idle.length) await until(() => idle.length > 0 || inFlight === 0)
      if (!idle.length) break
      idle.shift()!()
      await Bun.sleep(5)
    }
  }
  const showAll = () => observerCallback(anchors.map((target) => ({ isIntersecting: true, target })))
  const hover = () => {
    const anchor = new hoverAnchor("/blog/h")
    for (const fn of documentListeners.get("mouseover") ?? []) fn({ target: { closest: () => anchor } } as never)
  }
  const focus = () => {
    const anchor = new hoverAnchor("/blog/h")
    for (const fn of documentListeners.get("focusin") ?? []) fn({ target: { closest: () => anchor } } as never)
  }
  const hoverOn = (anchor: unknown) => {
    for (const fn of documentListeners.get("mouseover") ?? []) fn({ target: { closest: () => anchor } } as never)
  }
  const mutate = (target: unknown) => {
    for (const callback of mutationCallbacks) callback([{ target }])
  }
  const fire = (type: string, anchor: unknown, relatedTarget: unknown = null) => {
    for (const fn of documentListeners.get(type) ?? [])
      fn({ target: { closest: () => anchor }, relatedTarget } as never)
  }
  return {
    observed,
    anchors,
    report: (entries: Array<{ isIntersecting: boolean; target: unknown }>) => observerCallback(entries),
    requests,
    showAll,
    runIdle,
    hover,
    hoverOn,
    mutate,
    focus,
    fire,
    idle,
    cleanup,
    stats: () => ({ chunkLoads, maxInFlight }),
  }
}

describe("tap, render and prefetchDelay", () => {
  class DelayedAnchor extends hoverAnchor {
    override getAttribute(name: string) {
      return name === "data-hamur-prefetch-delay" ? "50" : super.getAttribute(name)
    }
  }

  test("a pointerdown on a tap link starts the chunk import before the click, even under saveData; a hover does nothing", async () => {
    const { fire, cleanup, stats } = prefetchSetup({ saveData: true })
    try {
      const anchor = new AnchorStub("/blog/t", "tap")
      fire("mouseover", anchor)
      await Bun.sleep(10)
      expect(stats().chunkLoads).toBe(0)
      fire("pointerdown", anchor)
      await until(() => stats().chunkLoads > 0)
      expect(stats().chunkLoads).toBeGreaterThan(0)
      expect(documentListeners.get("touchstart") ?? []).toHaveLength(0)
    } finally {
      cleanup()
    }
  })

  test("the pointerdown on a default link the hover prefetched sends no second request", async () => {
    const { fire, requests, cleanup } = prefetchSetup()
    try {
      const anchor = new hoverAnchor("/blog/h")
      fire("mouseover", anchor)
      await until(() => requests.length > 0)
      fire("pointerdown", anchor)
      await Bun.sleep(20)
      expect(requests).toEqual(["/blog/h"])
    } finally {
      cleanup()
    }
  })

  test("a 30 ms hover with prefetchDelay 50 sends no request and a 60 ms one sends one", async () => {
    const { fire, requests, cleanup } = prefetchSetup()
    try {
      const anchor = new DelayedAnchor("/blog/h")
      fire("mouseover", anchor)
      await Bun.sleep(30)
      fire("mouseout", anchor)
      await Bun.sleep(40)
      expect(requests).toEqual([])
      fire("mouseover", anchor)
      await until(() => requests.length > 0)
      fire("mouseout", anchor)
      await Bun.sleep(30)
      expect(requests).toHaveLength(1)
    } finally {
      cleanup()
    }
  })

  test("a click within prefetchDelay cancels the delayed prefetch", async () => {
    const { fire, requests, cleanup } = prefetchSetup()
    try {
      const anchor = new DelayedAnchor("/blog/h")
      fire("mouseover", anchor)
      await Bun.sleep(10)
      for (const fn of documentListeners.get("click") ?? [])
        fn({ target: { closest: () => anchor }, button: 0, defaultPrevented: false, preventDefault() {} } as never)
      await until(() => location.href === "http://localhost/blog/h" && navigator!.get().state === "idle")
      const afterClick = requests.length
      await Bun.sleep(70)
      expect(requests).toHaveLength(afterClick)
    } finally {
      cleanup()
    }
  })

  test("a refused hover prefetch is not kept, and the press that focuses the link sends no second one; keyboard focus does", async () => {
    const sent: unknown[] = []
    const refuse = async (input: unknown) => {
      sent.push(input)
      return routesAnswer({ post: { error: { status: 401, message: "Sign in first" } } })
    }
    const { fire, cleanup } = prefetchSetup(undefined, { fetch: refuse })
    try {
      const anchor = new hoverAnchor("/blog/h")
      fire("mouseover", anchor)
      await until(() => sent.length === 1)
      await Bun.sleep(20)
      fire("mousedown", anchor)
      fire("focusin", anchor)
      fire("mouseup", anchor)
      await Bun.sleep(20)
      expect(sent).toHaveLength(1)
      fire("focusin", anchor)
      await until(() => sent.length === 2)
      expect(sent).toHaveLength(2)
    } finally {
      cleanup()
    }
  })

  test("a mouseout into the link's own child keeps the delayed prefetch", async () => {
    const { fire, requests, cleanup } = prefetchSetup()
    try {
      const child = {}
      const anchor = Object.assign(new DelayedAnchor("/blog/h"), { contains: (node: unknown) => node === child })
      fire("mouseover", anchor)
      await Bun.sleep(10)
      fire("mouseout", anchor, child)
      await until(() => requests.length > 0)
      await Bun.sleep(30)
      expect(requests).toHaveLength(1)
    } finally {
      cleanup()
    }
  })

  test("render links are queued after mount without being observed, at most 4 at once, chunks only", async () => {
    const { observed, requests, runIdle, idle, cleanup, stats } = prefetchSetup(undefined, {}, "render")
    try {
      expect(observed).toHaveLength(0)
      expect(idle).toHaveLength(1)
      await runIdle()
      expect(stats()).toEqual({ chunkLoads: 100, maxInFlight: 4 })
      expect(requests).toEqual([])
    } finally {
      cleanup()
    }
  })

  test("canAutoPrefetch still holds render links back under saveData", async () => {
    const { idle, runIdle, cleanup, stats } = prefetchSetup({ saveData: true }, {}, "render")
    try {
      expect(idle).toHaveLength(0)
      await runIdle()
      expect(stats().chunkLoads).toBe(0)
    } finally {
      cleanup()
    }
  })

  test("render links a navigation dropped are queued again once it ends", async () => {
    const { runIdle, idle, cleanup, stats } = prefetchSetup(undefined, {}, "render")
    try {
      idle.shift()!()
      expect(stats().chunkLoads).toBe(4)
      await navigator!.navigate("/plain")
      await until(() => idle.length > 0)
      await runIdle()
      expect(stats().chunkLoads).toBe(100)
    } finally {
      cleanup()
    }
  })
})

describe("plain anchors and document targets", () => {
  type FakeLink = { rel: string; as: string; href: string; getAttribute(name: string): string | undefined }
  const documentLinks = () => {
    const links: FakeLink[] = []
    const fake = document as unknown as {
      head: { append(link: FakeLink): void }
      createElement: () => FakeLink
      querySelectorAll: () => unknown[]
    }
    fake.head = { append: (link) => void links.push(link) }
    fake.createElement = () =>
      ({
        rel: "",
        as: "",
        href: "",
        getAttribute() {
          return (this as unknown as Record<string, string>)[arguments[0] as string]
        },
      }) as FakeLink
    fake.querySelectorAll = () => links
    return links
  }
  const bare: LazyRoute = {
    ...page("bare", "/bare"),
    component: async () => ({ default: "bare", meta: { scripts: false } }),
  }

  test("an anchor appended after mount is observed once per animation frame, however many mutations arrive", async () => {
    const { observed, mutate, cleanup } = prefetchSetup()
    try {
      const late = new AnchorStub("/blog/late")
      let scans = 0
      ;(document as unknown as { querySelectorAll: () => unknown[] }).querySelectorAll = () => (scans++, [late])
      mutate(late)
      mutate(late)
      mutate(late)
      expect(scans).toBe(0)
      await until(() => scans > 0)
      expect(scans).toBe(1)
      expect(observed.filter((anchor) => anchor === late)).toHaveLength(1)
    } finally {
      cleanup()
    }
  })

  test("a render anchor appended after mount is queued for the idle prefetch", async () => {
    const { idle, mutate, runIdle, cleanup, stats } = prefetchSetup(undefined, {}, "render")
    try {
      await runIdle()
      const before = stats().chunkLoads
      const late = new AnchorStub("/blog/late", "render")
      ;(document as unknown as { querySelectorAll: () => unknown[] }).querySelectorAll = () => [late]
      mutate(late)
      await until(() => idle.length > 0)
      expect(idle).toHaveLength(1)
      await runIdle()
      expect(stats().chunkLoads).toBeGreaterThan(before)
    } finally {
      cleanup()
    }
  })

  test("hovering a link to a scripts: false page adds one prefetch link for the document and no preloads", async () => {
    const { hoverOn, cleanup } = prefetchSetup(undefined, { routes: [page("index", "/"), bare] })
    try {
      const links = documentLinks()
      hoverOn(new hoverAnchor("/bare"))
      await until(() => links.length > 0)
      hoverOn(new hoverAnchor("/bare"))
      await Bun.sleep(20)
      expect(links.map(({ rel, as, href }) => ({ rel, as, href }))).toEqual([
        { rel: "prefetch", as: "document", href: "http://localhost/bare" },
      ])
    } finally {
      cleanup()
    }
  })

  test("a scripts: false target still gets its document prefetch where speculation rules are on, because they select only reload and external links", async () => {
    const { hoverOn, cleanup } = prefetchSetup(undefined, { routes: [page("index", "/"), bare] })
    const had = Object.getOwnPropertyDescriptor(globalThis, "HTMLScriptElement")
    Object.defineProperty(globalThis, "HTMLScriptElement", {
      value: { supports: () => true },
      configurable: true,
      writable: true,
    })
    try {
      const links = documentLinks()
      ;(document as unknown as { querySelector: () => unknown }).querySelector = () => ({ textContent: "{}" })
      hoverOn(new hoverAnchor("/bare"))
      await until(() => links.length > 0)
      expect(links.map(({ as, href }) => ({ as, href }))).toEqual([{ as: "document", href: "http://localhost/bare" }])
    } finally {
      if (had) Object.defineProperty(globalThis, "HTMLScriptElement", had)
      else delete g.HTMLScriptElement
      cleanup()
    }
  })

  test("useRouter().prefetch of a scripts: false page follows the same rule, adding the document link once", async () => {
    const { requests, cleanup } = prefetchSetup(undefined, {
      routes: [page("index", "/"), { ...bare, hasLoader: true }],
    })
    try {
      const links = documentLinks()
      expect(await navigator!.prefetch("/bare")).toEqual({ type: "chunks" })
      await navigator!.prefetch("/bare")
      expect(links.map(({ as, href }) => ({ as, href }))).toEqual([{ as: "document", href: "http://localhost/bare" }])
      expect(requests.length).toBeLessThanOrEqual(1)
    } finally {
      cleanup()
    }
  })

  test("a data-hamur-reload link is prefetched as a document without loading its chunks", async () => {
    const { hoverOn, cleanup, stats } = prefetchSetup()
    try {
      const links = documentLinks()
      class ReloadAnchor extends hoverAnchor {
        override hasAttribute(name: string) {
          return name === "data-hamur-reload" || super.hasAttribute(name)
        }
      }
      hoverOn(new ReloadAnchor("/blog/x"))
      await until(() => links.length > 0)
      expect(links.map(({ as, href }) => ({ as, href }))).toEqual([{ as: "document", href: "http://localhost/blog/x" }])
      expect(stats().chunkLoads).toBe(0)
    } finally {
      cleanup()
    }
  })
})

describe("chunk graph prefetch", () => {
  const prefetching = (connection?: object) => {
    const calls: number[] = []
    g.__hamur_prefetch = () => void calls.push(calls.length)
    const route = {
      name: "index",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    }
    const setup = prefetchSetup(connection, { route, payload: { route: "index", data: {} } })
    return { calls, ...setup, cleanup: () => (delete g.__hamur_prefetch, setup.cleanup()) }
  }

  test("after the first mount the chunk graph is scanned once, at idle time", async () => {
    const { calls, idle, runIdle, cleanup } = prefetching()
    try {
      expect(idle).toHaveLength(0)
      navigatorReady(navigator!)
      expect(idle).toHaveLength(1)
      expect(calls).toHaveLength(0)
      await runIdle()
      expect(calls).toHaveLength(1)
    } finally {
      cleanup()
    }
  })

  test("each navigation schedules one more scan, however many ended before the idle callback", async () => {
    const { calls, idle, runIdle, cleanup } = prefetching()
    try {
      navigatorReady(navigator!)
      await runIdle()
      await navigator!.navigate("/plain")
      await navigator!.navigate("/")
      expect(idle).toHaveLength(1)
      await runIdle()
      expect(calls).toHaveLength(2)
    } finally {
      cleanup()
    }
  })

  test("canAutoPrefetch holds the scan back under saveData", async () => {
    const { calls, idle, runIdle, cleanup } = prefetching({ saveData: true })
    try {
      navigatorReady(navigator!)
      await navigator!.navigate("/plain")
      expect(idle).toHaveLength(0)
      await runIdle()
      expect(calls).toHaveLength(0)
    } finally {
      cleanup()
    }
  })

  test("a build without a chunk graph schedules nothing", async () => {
    const { idle, cleanup } = prefetchSetup()
    try {
      navigatorReady(navigator!)
      await navigator!.navigate("/plain")
      expect(idle).toHaveLength(0)
    } finally {
      cleanup()
    }
  })

  test("a destroyed navigator runs no queued scan", async () => {
    const { calls, idle, cleanup } = prefetching()
    try {
      navigatorReady(navigator!)
      expect(idle).toHaveLength(1)
      navigator!.destroy()
      idle.shift()!()
      await Bun.sleep(5)
      expect(calls).toHaveLength(0)
    } finally {
      cleanup()
    }
  })
})

describe("render imports preload", () => {
  const recording = () => {
    const log: string[] = []
    g.__hamur_render = (names: string[]) => void log.push(`render ${names.join(",")}`)
    return { log, done: () => void delete g.__hamur_render }
  }

  test("a navigation calls __hamur_render with the chain and the root before the first module import, then with the page's layout", async () => {
    const { log, done } = recording()
    try {
      navigator = makeNavigator({
        root,
        routes: [
          page("plain", "/plain"),
          {
            ...page("admin", "/admin"),
            component: async () => (log.push("import admin"), { default: "admin", meta: { layout: "admin" } }),
          },
        ],
        layouts: { default: async () => ({ default: "D" }), admin: async () => ({ default: "A" }) },
        baseURL: "/",
        payload: {},
        adapter: { update() {} },
      })
      await navigator.navigate("/plain")
      log.length = 0
      await navigator.navigate("/admin")
      expect(log).toEqual(["render admin,app:root", "import admin", "render layout:admin"])
      log.length = 0
      await navigator.navigate("/plain")
      expect(log).toEqual(["render plain,app:root", "render layout:default"])
    } finally {
      done()
    }
  })

  test("the first navigation of a resumed page also preloads the layout on screen, which never ran in the browser; later ones do not", async () => {
    const { log, done } = recording()
    try {
      navigator = makeNavigator({
        root,
        routes: [page("index", "/"), page("about", "/about"), page("plain", "/plain")],
        layouts: { default: async () => ({ default: "D" }) },
        baseURL: "/",
        route: {
          name: "index",
          path: "/",
          fullPath: "/",
          params: {},
          query: {},
          search: {},
          hash: "",
          meta: {},
          matched: [],
        },
        payload: { route: { meta: {}, search: {} }, data: {}, state: {}, config: {}, serverRendered: true },
        hydrated: true,
        resumed: true,
        adapter: { update() {} },
      })
      navigatorReady(navigator)
      await navigator.navigate("/about")
      expect(log).toEqual(["render about,app:root,layout:default", "render layout:default"])
      log.length = 0
      await navigator.navigate("/plain")
      expect(log).toEqual(["render plain,app:root"])
    } finally {
      done()
    }
  })

  test("a hover and a focus prefetch call it with the target's chain; a visible link's prefetch does not", async () => {
    const { log, done } = recording()
    const { hover, focus, showAll, runIdle, cleanup, stats } = prefetchSetup()
    try {
      showAll()
      await runIdle()
      expect(stats().chunkLoads).toBe(100)
      expect(log).toEqual([])
      hover()
      await until(() => log.length > 0)
      expect(log).toEqual(["render post,app:root"])
      log.length = 0
      focus()
      await until(() => log.length > 0)
      expect(log).toEqual(["render post,app:root"])
    } finally {
      cleanup()
      done()
    }
  })

  test("useRouter().prefetch calls it, and a build without render imports defines no function to call", async () => {
    const { log, done } = recording()
    const { cleanup } = prefetchSetup()
    try {
      await navigator!.prefetch("/plain")
      expect(log).toEqual(["render plain,app:root"])
      done()
      expect(await navigator!.prefetch("/plain")).toEqual({ type: "chunks" })
    } finally {
      cleanup()
      done()
    }
  })
})

test("100 visible links load chunks only, at most 4 at once, after an idle callback", async () => {
  const { observed, requests, showAll, runIdle, idle, cleanup, stats } = prefetchSetup()
  try {
    expect(observed).toHaveLength(100)
    showAll()
    expect(stats().chunkLoads).toBe(0)
    expect(idle).toHaveLength(1)
    await runIdle()
    expect(stats()).toEqual({ chunkLoads: 100, maxInFlight: 4 })
    expect(requests).toEqual([])
  } finally {
    cleanup()
  }
})

class ClassedAnchor extends hoverAnchor {
  current = "/blog/h"
  classes = new Set<string>()
  classList = {
    add: (...tokens: string[]) => tokens.forEach((token) => this.classes.add(token)),
    remove: (...tokens: string[]) => tokens.forEach((token) => this.classes.delete(token)),
    contains: (token: string) => this.classes.has(token),
  }
  override getAttribute(name: string) {
    return name === "href" ? this.current : name === "data-hamur-prefetched-class" ? "ready" : super.getAttribute(name)
  }
}

test("a hovered link gets its prefetched class once the prefetch loaded, and loses it when its href changes", async () => {
  const { hoverOn, mutate, runIdle, cleanup } = prefetchSetup()
  try {
    const anchor = new ClassedAnchor("/blog/h")
    hoverOn(anchor)
    await until(() => anchor.classes.has("ready"))
    expect([...anchor.classes]).toEqual(["ready"])
    mutate(anchor)
    expect([...anchor.classes]).toEqual(["ready"])
    anchor.current = "/blog/other"
    mutate(anchor)
    expect([...anchor.classes]).toEqual([])
    await runIdle()
  } finally {
    cleanup()
  }
})

test("a prefetch that finishes after the anchor's href changed adds no class", async () => {
  const { hoverOn, requests, cleanup } = prefetchSetup()
  try {
    const anchor = new ClassedAnchor("/blog/h")
    hoverOn(anchor)
    anchor.current = "/blog/other"
    await until(() => requests.length > 0)
    await Bun.sleep(30)
    expect([...anchor.classes]).toEqual([])
  } finally {
    cleanup()
  }
})

class CarriedAnchor extends AnchorStub {
  constructor(
    path: string,
    readonly carried: string | null,
  ) {
    super(path)
  }
  override getAttribute(name: string) {
    return name === "href" ? this.path : null
  }
  override hasAttribute() {
    return false
  }
  closest(selector: string) {
    return selector === "[data-hamur-prefetch]" && this.carried !== null ? { getAttribute: () => this.carried } : null
  }
}

test('a plain anchor prefetches on hover through the closest data-hamur-prefetch, and "false" there turns it off', async () => {
  const { hoverOn, cleanup, stats } = prefetchSetup()
  try {
    hoverOn(new CarriedAnchor("/blog/h", null))
    await Bun.sleep(30)
    expect(stats().chunkLoads).toBe(0)
    hoverOn(new CarriedAnchor("/blog/h", "false"))
    await Bun.sleep(30)
    expect(stats().chunkLoads).toBe(0)
    hoverOn(new CarriedAnchor("/blog/h", "hover"))
    await until(() => stats().chunkLoads > 0)
    expect(stats().chunkLoads).toBeGreaterThan(0)
  } finally {
    cleanup()
  }
})

test('an external Link\'s data-hamur-prefetch="false" keeps an ancestor\'s data-hamur-prefetch="hover" from prefetching it', async () => {
  const { hoverOn, cleanup, stats } = prefetchSetup()
  const own: Record<string, string> = { href: "/blog/h", rel: "external", "data-hamur-prefetch": "false" }
  const body: Record<string, string> = { "data-hamur-prefetch": "hover" }
  class ExternalAnchor extends AnchorStub {
    override getAttribute(name: string) {
      return own[name] ?? null
    }
    override hasAttribute(name: string) {
      return name in own
    }
    closest(selector: string) {
      const name = selector.slice(1, -1)
      return name in own ? this : name in body ? { getAttribute: (key: string) => body[key] ?? null } : null
    }
  }
  try {
    hoverOn(new ExternalAnchor("/blog/h"))
    await Bun.sleep(30)
    expect(stats().chunkLoads).toBe(0)
  } finally {
    cleanup()
  }
})

test("a navigation drops the visible prefetches not yet started", async () => {
  const { showAll, runIdle, idle, cleanup, stats } = prefetchSetup()
  try {
    showAll()
    idle.shift()!()
    expect(stats().chunkLoads).toBe(4)
    await navigator!.navigate("/plain")
    await runIdle()
    expect(stats().chunkLoads).toBe(4)
  } finally {
    cleanup()
  }
})

test("a click during a pending pop pushes at the index after the popped entry", async () => {
  history.replaceState(null, "", "/slow")
  let held = true
  const { navigator } = setup((url) => {
    if (url.includes("slow") && held) {
      held = false
      return new Promise(() => {})
    }
    return Promise.resolve(routesAnswer({}))
  })
  const slowEntry = entry()
  await navigator.navigate("/plain")
  expect(entry().hamurIndex).toBe(1)
  pop("/slow", slowEntry)
  await Bun.sleep(0)
  await navigator.navigate("/login")
  expect(location.href).toBe("http://localhost/login")
  expect(entry().hamurIndex).toBe(1)
})

test("a cancelled pop whose history.go fires no popstate does not swallow the next back", async () => {
  const { updates, navigator } = guardSetup()
  await navigator.navigate("/plain")
  pop("/guarded", { hamurKey: "g", hamurIndex: 5 })
  await until(() => goes.length === 1)
  expect(goes).toEqual([-4])
  pop("/", { hamurKey: "i", hamurIndex: 0 })
  await until(() => updates.length === 2)
  expect(updates).toEqual(["/plain", "/"])
})

test("a hash-only navigate keeps the queued visible prefetches", async () => {
  const { showAll, runIdle, idle, cleanup, stats } = prefetchSetup()
  try {
    showAll()
    idle.shift()!()
    await navigator!.navigate("/#top")
    await Bun.sleep(10)
    await runIdle()
    expect(stats().chunkLoads).toBe(100)
  } finally {
    cleanup()
  }
})

function staticSetup(
  update: (ctx: { route: { name: string }; payload: { data?: unknown } }, app: AppContext) => void | Promise<void>,
  respond: (url: string) => Promise<Response>,
) {
  setPrerenderedData(true)
  setBuildId("b1")
  const calls: string[] = []
  const requests: string[] = []
  const app = testApp({ state: createState({ kept: "client" }) })
  app.hooks!.hook("page:finish", (route) => void calls.push(`finish:${route.name}:${app.asyncData!.hydrating}`))
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: {},
    app,
    adapter: { update: (ctx) => update(ctx as never, app) },
    fetch: async (input) => (requests.push(input), respond(input)),
  })
  return { calls, requests, app, navigator }
}

const payloadAnswer = (route: string, extra: { async?: object; state?: object; data?: object } = {}) =>
  jsonResponse({
    route,
    data: { ...extra.data, ...(extra.async ? { $async: extra.async } : {}) },
    state: extra.state ?? {},
    buildId: "b1",
  })

function staticCleanup(): void {
  setPrerenderedData(false)
  setBuildId(undefined)
}

test("a static navigation reads the payload file of a page without a loader and restores $async and new state keys before update", async () => {
  try {
    const seen: unknown[] = []
    const { calls, requests, app, navigator } = staticSetup(
      (ctx, app) => {
        seen.push({
          hydrating: app.asyncData!.hydrating,
          k: app.asyncData!.get("k")?.data,
          kept: app.state.get("kept"),
          fresh: app.state.get("fresh"),
          data: ctx.payload.data,
        })
        calls.push(`update:${ctx.route.name}`)
      },
      async () =>
        payloadAnswer("plain", {
          async: { k: { data: 42 } },
          state: { kept: "build", fresh: "build" },
          data: { plain: { x: 1 } },
        }),
    )
    await navigator.navigate("/plain?q=1")
    expect(requests).toEqual(["/plain/_payload.json?_b=b1"])
    expect(seen).toEqual([{ hydrating: true, k: 42, kept: "client", fresh: "build", data: { plain: { x: 1 } } }])
    expect(calls).toEqual(["update:plain", "finish:plain:false"])
    expect(app.asyncData!.hydrating).toBe(false)
  } finally {
    staticCleanup()
  }
})

test("hydrating stays true until update's promise resolves", async () => {
  try {
    let paint = () => {}
    const { app, navigator } = staticSetup(
      () => new Promise<void>((resolve) => (paint = resolve)),
      async () => payloadAnswer("plain"),
    )
    const unpainted = paint
    const done = navigator.navigate("/plain")
    await until(() => paint !== unpainted)
    expect(app.asyncData!.hydrating).toBe(true)
    paint()
    await done
    expect(app.asyncData!.hydrating).toBe(false)
  } finally {
    staticCleanup()
  }
})

test("a failed static navigation ends the hydration it started", async () => {
  try {
    const originalReport = g.reportError
    const reported: unknown[] = []
    g.reportError = (error) => void reported.push(error)
    try {
      const { app, navigator } = staticSetup(
        () => {
          throw new Error("paint failed")
        },
        async () => payloadAnswer("plain", { async: { k: { data: 1 } } }),
      )
      await navigator.navigate("/plain")
      expect(app.asyncData!.hydrating).toBe(false)
      expect(assigned).toEqual(["http://localhost/plain"])
      expect(reported).toHaveLength(1)
    } finally {
      g.reportError = originalReport
    }
  } finally {
    staticCleanup()
  }
})

test("a superseded static navigation ends its hydration, and only its own", async () => {
  try {
    const paints: Array<() => void> = []
    let release = () => {}
    const { app, navigator } = staticSetup(
      () => new Promise<void>((resolve) => void paints.push(resolve)),
      async (url) =>
        url.startsWith("/login")
          ? new Promise<Response>((resolve) => (release = () => resolve(payloadAnswer("login"))))
          : payloadAnswer("plain"),
    )
    const unheld = release
    const first = navigator.navigate("/plain")
    await until(() => paints.length === 1)
    expect(app.asyncData!.hydrating).toBe(true)
    const second = navigator.navigate("/login")
    await until(() => release !== unheld)
    paints[0]!()
    await first
    expect(app.asyncData!.hydrating).toBe(false)
    release()
    await until(() => paints.length === 2)
    expect(app.asyncData!.hydrating).toBe(true)
    paints[1]!()
    await second
    expect(app.asyncData!.hydrating).toBe(false)
  } finally {
    staticCleanup()
  }
})

test("a static navigation redirected while it renders ends its hydration, and the target restores its own", async () => {
  try {
    const seen: string[] = []
    const { app, navigator } = staticSetup(
      (ctx, app) => {
        seen.push(`${ctx.route.name}:${app.asyncData!.hydrating}:${String(app.asyncData!.get("k")?.data)}`)
        if (ctx.route.name === "plain") void navigator!.navigate("/login")
      },
      async (url) =>
        url.startsWith("/login")
          ? payloadAnswer("login", { async: { k: { data: "login" } } })
          : payloadAnswer("plain", { async: { k: { data: "plain" } } }),
    )
    await navigator.navigate("/plain")
    await until(() => seen.length === 2 && !app.asyncData!.hydrating)
    expect(seen).toEqual(["plain:true:plain", "login:true:login"])
    expect(app.asyncData!.hydrating).toBe(false)
  } finally {
    staticCleanup()
  }
})

test("a static prefetch reads the payload file of a page without a loader, and the navigation reuses it", async () => {
  try {
    const { requests, navigator } = staticSetup(
      () => {},
      async () => payloadAnswer("plain"),
    )
    await navigator.prefetch("/plain")
    await navigator.navigate("/plain")
    expect(requests).toEqual(["/plain/_payload.json?_b=b1"])
  } finally {
    staticCleanup()
  }
})

test("a payload file behind a Basic challenge: the navigation is a document load, a prefetch only loads chunks and is not kept", async () => {
  try {
    const challenge = async () =>
      new Response(stringify({ status: 401, message: "Unauthorized" }), {
        status: 401,
        headers: { "content-type": "application/json", "www-authenticate": 'Basic realm="docs"' },
      })
    const { requests, navigator } = staticSetup(() => {}, challenge)
    expect(await navigator.prefetch("/plain")).toEqual({ type: "chunks" })
    expect(assigned).toEqual([])
    await navigator.navigate("/plain")
    expect(requests).toEqual(["/plain/_payload.json?_b=b1", "/plain/_payload.json?_b=b1"])
    expect(assigned).toEqual(["http://localhost/plain"])
  } finally {
    staticCleanup()
  }
})

/** A server preset build that writes `_payloads.json`; `answer` answers the list, the payload files and the parts, the rest is `load`'s. */
function listSetup(
  answer: (url: URL) => Promise<Response | undefined> | Response | undefined,
  extra: Partial<NavigatorOptions> = {},
) {
  setBuildId("b1")
  return setup(
    async (input) =>
      (await answer(new URL(input, "http://localhost"))) ??
      routesAnswer({ slow: { from: "load" }, fast: { from: "load" } }),
    { paths: { ...emptyClientPaths(), payloads: true }, ...extra },
  )
}

const listAnswer = (paths: string[], buildId = "b1") => jsonResponse({ buildId, paths })
const notFoundAnswer = () => new Response("missing", { status: 404, headers: { "content-type": "text/plain" } })
const sentPaths = (requests: Array<{ url: string }>) => requests.map(({ url }) => url)

describe("the payload list", () => {
  afterEach(() => setBuildId(undefined))

  test("a navigation to a listed path reads its file and runs no load; one to another path runs load", async () => {
    const { requests, updates, navigator } = listSetup(({ pathname }) =>
      pathname === "/_payloads.json"
        ? listAnswer(["/slow"])
        : pathname === "/slow/_payload.json"
          ? jsonResponse({ route: "slow", data: { slow: { from: "file" } }, state: {}, buildId: "b1" })
          : undefined,
    )
    await navigator.navigate("/slow")
    await navigator.navigate("/fast")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/slow/_payload.json?_b=b1", "/fast"])
    expect(updates.map(({ data }) => data)).toEqual([{ slow: { from: "file" } }, { fast: { from: "load" } }])
  })

  test("a navigation that starts while the list is in flight loads its chunks meanwhile and waits for the list", async () => {
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    let loaded = false
    const { requests, updates, navigator } = listSetup(
      async ({ pathname }) => {
        if (pathname === "/_payloads.json") return held.then(() => listAnswer(["/slow"]))
        if (pathname === "/slow/_payload.json")
          return jsonResponse({ route: "slow", data: { slow: { from: "file" } }, state: {}, buildId: "b1" })
        return undefined
      },
      {
        routes: [
          page("index", "/"),
          { ...page("slow", "/slow", true), component: async () => ((loaded = true), { default: "slow" }) },
        ],
      },
    )
    const going = navigator.navigate("/slow")
    await Bun.sleep(5)
    expect(loaded).toBe(true)
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1"])
    release()
    await going
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/slow/_payload.json?_b=b1"])
    expect(updates.at(-1)?.data).toEqual({ slow: { from: "file" } })
  })

  /** `/account` and `/login` are listed; `extra` adds a guard, a middleware or a meta to `/account`. */
  function accountSetup(account: Partial<LazyRoute> = {}, extra: Partial<NavigatorOptions> = {}) {
    const file = (route: string) =>
      jsonResponse({ route, data: { [route]: { from: "file" } }, state: {}, buildId: "b1" })
    return listSetup(
      ({ pathname }) =>
        pathname === "/_payloads.json"
          ? listAnswer(["/account", "/login"])
          : pathname === "/account/_payload.json"
            ? file("account")
            : pathname === "/login/_payload.json"
              ? file("login")
              : undefined,
      {
        routes: [
          page("index", "/"),
          { ...page("account", "/account", true), ...account },
          page("login", "/login", true),
        ],
        ...extra,
      },
    )
  }

  test("a beforeEach guard that redirects reads only the target's file", async () => {
    const { requests, navigator } = accountSetup()
    navigator.beforeEach((to) => (to.path === "/account" ? "/login" : true))
    await navigator.navigate("/account")
    expect(location.href).toBe("http://localhost/login")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/login/_payload.json?_b=b1"])
  })

  test("a middleware that rewrites reads only the rewrite's file", async () => {
    const { requests, navigator } = accountSetup({
      component: async () => ({ default: "account", meta: { middleware: [() => rewrite("/login")] } }),
    })
    await navigator.navigate("/account")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/login/_payload.json?_b=b1"])
  })

  test("a blocked navigation reads no file", async () => {
    const { requests, navigator } = accountSetup()
    navigator.block(() => true)
    await navigator.navigate("/account")
    expect(location.href).toBe("http://localhost/")
    expect(requests.some(({ url }) => url.includes("_payload.json"))).toBe(false)
  })

  test("a revisit within staleTime reads the file once", async () => {
    const { requests, navigator } = accountSetup({}, { data: { staleTime: 60_000 } })
    await navigator.navigate("/account")
    await navigator.navigate("/login")
    await navigator.navigate("/account")
    expect(sentPaths(requests)).toEqual([
      "/_payloads.json?_b=b1",
      "/account/_payload.json?_b=b1",
      "/login/_payload.json?_b=b1",
    ])
  })

  test("a page with meta.scripts false is a document load and reads no file", async () => {
    const { requests, navigator } = accountSetup({
      component: async () => ({ default: "account", meta: { scripts: false } }),
    })
    await navigator.navigate("/account")
    expect(assigned).toEqual(["http://localhost/account"])
    expect(requests.some(({ url }) => url.includes("_payload.json"))).toBe(false)
  })

  for (const [label, list] of [
    ["a list of another build", () => listAnswer(["/slow"], "b0")],
    ["a list that is a 404", notFoundAnswer],
  ] as const)
    test(`${label} counts as empty: the navigation runs load, and the list is asked for once`, async () => {
      const { requests, updates, navigator } = listSetup(({ pathname }) =>
        pathname === "/_payloads.json" ? list() : undefined,
      )
      await navigator.navigate("/slow")
      await navigator.navigate("/fast")
      expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/slow", "/fast"])
      expect(updates[0]?.data).toEqual({ slow: { from: "load" } })
    })

  test("a part is fetched once at its asset URL and filled in; a part in the cache makes no request", async () => {
    const { requests, updates, navigator } = listSetup(
      ({ pathname }) => {
        if (pathname === "/_payloads.json") return listAnswer(["/slow", "/fast"])
        if (pathname === "/assets/payload/0123456789abcdef.json") return new Response(stringify({ tree: [1, 2] }))
        const route = pathname.slice(1, -"/_payload.json".length)
        return pathname.endsWith("/_payload.json")
          ? jsonResponse({ route, data: {}, parts: { [route]: "0123456789abcdef" }, state: {}, buildId: "b1" })
          : undefined
      },
      { publicPath: "/assets/" },
    )
    await navigator.navigate("/slow")
    await navigator.navigate("/fast")
    expect(sentPaths(requests)).toEqual([
      "/_payloads.json?_b=b1",
      "/slow/_payload.json?_b=b1",
      "/assets/payload/0123456789abcdef.json",
      "/fast/_payload.json?_b=b1",
    ])
    expect(updates.map(({ data }) => data)).toEqual([{ slow: { tree: [1, 2] } }, { fast: { tree: [1, 2] } }])
  })

  test("pages that share a part give adapter.update one object for it, each page's file is still read, and a navigation asks for the part with no priority", async () => {
    const sent: Array<{ path: string; priority?: RequestPriority }> = []
    const { updates, navigator } = listSetup(() => undefined, {
      routes: [
        page("index", "/"),
        { ...page("docs", "/docs", true), children: [page("docs-a", "/docs/a"), page("docs-b", "/docs/b")] },
      ],
      fetch: async (input, init) => {
        const { pathname } = new URL(input, "http://localhost")
        sent.push({ path: pathname, ...(init?.priority ? { priority: init.priority } : {}) })
        if (pathname === "/_payloads.json") return listAnswer(["/docs/a", "/docs/b"])
        if (pathname.startsWith("/_hamur/payload/")) return new Response(stringify({ tree: [1, 2] }))
        return jsonResponse({ route: "docs", data: {}, parts: { docs: "0123456789abcdef" }, state: {}, buildId: "b1" })
      },
    })
    await navigator.navigate("/docs/a")
    await navigator.navigate("/docs/b")
    await navigator.navigate("/docs/a")
    expect(sent).toEqual([
      { path: "/_payloads.json" },
      { path: "/docs/a/_payload.json" },
      { path: "/_hamur/payload/0123456789abcdef.json" },
      { path: "/docs/b/_payload.json" },
    ])
    const [first, ...rest] = updates.map(({ data }) => (data as { docs?: unknown }).docs)
    expect(first).toEqual({ tree: [1, 2] })
    expect(rest).toHaveLength(2)
    for (const docs of rest) expect(docs).toBe(first)
  })

  test("a part that fails runs load", async () => {
    const { requests, updates, navigator } = listSetup(({ pathname }) => {
      if (pathname === "/_payloads.json") return listAnswer(["/slow"])
      if (pathname.startsWith("/_hamur/payload/")) return notFoundAnswer()
      return pathname === "/slow/_payload.json"
        ? jsonResponse({ route: "slow", data: {}, parts: { slow: "0123456789abcdef" }, state: {}, buildId: "b1" })
        : undefined
    })
    await navigator.navigate("/slow")
    expect(sentPaths(requests)).toEqual([
      "/_payloads.json?_b=b1",
      "/slow/_payload.json?_b=b1",
      "/_hamur/payload/0123456789abcdef.json",
      "/slow",
    ])
    expect(updates.at(-1)?.data).toEqual({ slow: { from: "load" } })
  })
})

describe("a payload key with a query", () => {
  afterEach(() => setBuildId(undefined))

  const VUE = "/docs/dialog/_search/framework~3Dvue/_payload.json"
  const REACT = "/docs/dialog/_search/framework~3Dreact/_payload.json"
  const PLAIN = "/docs/dialog/_payload.json"
  const docsPage = (searchKeys: string[] | null): LazyRoute => ({
    ...page("docs", "/docs/:component", true),
    ...(searchKeys ? { searchKeys } : {}),
  })
  const fileAnswer = (framework: string | null) =>
    jsonResponse({
      route: "docs",
      data: { docs: { from: "file", framework }, $async: { k: { data: framework } } },
      state: {},
      buildId: "b1",
    })

  /** `/docs/:component` with `searchKeys`, on a build whose list holds the dialog page for no query, vue and react. */
  function keySetup(extra: Partial<NavigatorOptions> = {}, searchKeys: string[] | null = ["framework"]) {
    const app = testApp()
    const primed: unknown[] = []
    const prime = app.asyncData!.prime.bind(app.asyncData)
    app.asyncData!.prime = (entries) => (primed.push(entries), prime(entries))
    setBuildId("b1")
    const made = setup(
      async (input) => {
        const { pathname } = new URL(input, "http://localhost")
        if (pathname === "/_payloads.json")
          return listAnswer(["/docs/dialog", "/docs/dialog?framework=react", "/docs/dialog?framework=vue"])
        if (pathname === VUE) return fileAnswer("vue")
        if (pathname === REACT) return fileAnswer("react")
        if (pathname === PLAIN) return fileAnswer(null)
        return routesAnswer({ docs: { from: "load" } })
      },
      {
        app,
        routes: [page("index", "/"), docsPage(searchKeys)],
        paths: { ...emptyClientPaths(), payloads: true },
        ...extra,
      },
    )
    return { ...made, primed }
  }

  test("a link with a listed query reads the file of that query and runs no load, and its $async entries are primed", async () => {
    const { requests, updates, primed, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?framework=vue")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${VUE}?_b=b1`])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: "vue" } })
    expect(primed).toEqual([{ k: { data: "vue" } }])
  })

  test("a query key beside the declared ones reads the same file, and its $async entries are not primed", async () => {
    const { requests, updates, primed, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?utm_source=x&framework=vue")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${VUE}?_b=b1`])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: "vue" } })
    expect(primed).toEqual([])
  })

  test("a query with no declared key reads the file for no query", async () => {
    const { requests, updates, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?utm_source=x")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${PLAIN}?_b=b1`])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: null } })
  })

  test("a value the list does not hold runs load", async () => {
    const { requests, updates, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?framework=cobol")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/docs/dialog?framework=cobol"])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "load" } })
  })

  const withMiddleware: Array<[string, Partial<NavigatorOptions>]> = [
    ["a module's middleware", { middleware: [{ name: "pass", load: async () => ({ default: () => undefined }) }] }],
    [
      "a page's meta.middleware",
      {
        routes: [
          page("index", "/"),
          {
            ...docsPage(["framework"]),
            component: async () => ({ default: "docs", meta: { middleware: [() => undefined] } }),
          },
        ],
      },
    ],
  ]
  for (const [label, extra] of withMiddleware)
    test(`with ${label}, which sees the whole query, a key beside the declared ones runs load and the listed query reads its file`, async () => {
      const { requests, updates, navigator } = keySetup(extra)
      await navigator.navigate("/docs/dialog?utm_source=x&framework=vue")
      expect(sentPaths(requests)).not.toContain(`${VUE}?_b=b1`)
      expect(updates.at(-1)?.data).toEqual({ docs: { from: "load" } })
      await navigator.navigate("/docs/dialog?framework=react")
      expect(sentPaths(requests).at(-1)).toBe(`${REACT}?_b=b1`)
      expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: "react" } })
    })

  test("a page loader without searchKeys runs load for a URL with a query, and reads the file for one without", async () => {
    const { requests, navigator } = keySetup({}, null)
    await navigator.navigate("/docs/dialog?framework=vue")
    await navigator.navigate("/docs/dialog")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/docs/dialog?framework=vue", `${PLAIN}?_b=b1`])
  })

  for (const [label, layoutSearchKeys, expected] of [
    ["without searchKeys runs load", {}, "/docs/dialog?framework=vue"],
    ["with searchKeys = [] reads the file", { default: [] }, `${VUE}?_b=b1`],
  ] as const)
    test(`a layout loader ${label}`, async () => {
      const { requests, navigator } = keySetup({
        layouts: { default: async () => ({ default: "default" }) },
        layoutLoaders: ["default"],
        layoutSharedLoaders: { default: async () => ({ load: () => "layout" }) },
        layoutSearchKeys,
      })
      await navigator.navigate("/docs/dialog?framework=vue")
      expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", expected])
    })

  test("a click from ?framework=vue to ?framework=react reads the other file, and back to vue reads none", async () => {
    const { requests, updates, navigator } = keySetup()
    await navigator.navigate("/docs/dialog?framework=vue")
    await navigator.navigate("/docs/dialog?framework=react")
    await navigator.navigate("/docs/dialog?framework=react&utm_source=x")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${VUE}?_b=b1`, `${REACT}?_b=b1`])
    expect(updates.map(({ data }) => (data as { docs: { framework: string } }).docs.framework)).toEqual([
      "vue",
      "react",
      "react",
    ])
  })

  test("a prefetch and the click that follows send one request for the file", async () => {
    const { requests, updates, navigator } = keySetup()
    await navigator.prefetch("/docs/dialog?framework=vue")
    await navigator.navigate("/docs/dialog?framework=vue")
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", `${VUE}?_b=b1`])
    expect(updates.at(-1)?.data).toEqual({ docs: { from: "file", framework: "vue" } })
  })
})

describe("the islands a payload file names", () => {
  const preloaded: string[] = []
  beforeEach(() => {
    preloaded.length = 0
    g.__hamur_preload = (specifier: string, withRoot?: boolean) =>
      void preloaded.push(withRoot ? specifier : `closure only ${specifier}`)
  })
  afterEach(() => {
    delete g.__hamur_preload
    setBuildId(undefined)
  })
  const BOTH = ["#hamur-chunk/island-libraries/vue", "#hamur-chunk/islands/demo"]

  /** 100 visible links to `/blog/p<n>` and a hover link to `/blog/h`, every one with a payload file naming `islandKeys`. */
  function islandSetup(islandKeys?: unknown, extra: Partial<NavigatorOptions> = {}) {
    setBuildId("b1")
    const files: string[] = []
    const made = prefetchSetup(undefined, {
      paths: { ...emptyClientPaths(), payloads: true },
      fetch: async (input) => {
        const { pathname } = new URL(input, "http://localhost")
        if (pathname === "/_payloads.json")
          return listAnswer(["/blog/h", ...Array.from({ length: 100 }, (_, at) => `/blog/p${at}`)])
        if (!pathname.endsWith("/_payload.json")) return routesAnswer({ post: { from: "load" } })
        files.push(pathname)
        return jsonResponse({
          route: "post",
          data: { post: { from: "file" } },
          state: {},
          buildId: "b1",
          ...(islandKeys === undefined ? {} : { islandKeys }),
        })
      },
      ...extra,
    })
    return { ...made, files }
  }

  test("a hover preloads both islands of the file; prefetch() and the click send no second request and ask the preload again, which links each chunk once", async () => {
    const { hover, files, cleanup } = islandSetup(["island-libraries/vue", "islands/demo"])
    try {
      hover()
      await until(() => preloaded.length > 0)
      expect(preloaded).toEqual(BOTH)
      expect(await navigator!.prefetch("/blog/h")).toMatchObject({ type: "loaded" })
      await navigator!.navigate("/blog/h")
      expect(files).toEqual(["/blog/h/_payload.json"])
      expect(preloaded).toEqual([...BOTH, ...BOTH, ...BOTH])
    } finally {
      cleanup()
    }
  })

  test("a visible prefetch preloads no island; the click that reads its held file does, with no second request", async () => {
    const { showAll, runIdle, files, cleanup } = islandSetup(["island-libraries/vue", "islands/demo"])
    try {
      showAll()
      await runIdle()
      expect(files).toHaveLength(32)
      expect(preloaded).toEqual([])
      const held = files[0]!
      await navigator!.navigate(held.slice(0, -"/_payload.json".length))
      expect(files.filter((path) => path === held)).toHaveLength(1)
      expect(files).toHaveLength(32)
      expect(preloaded).toEqual(BOTH)
    } finally {
      cleanup()
    }
  })

  test("a file with no field calls nothing, a key repeated in one file is one call, and no _preload global does nothing", async () => {
    const none = islandSetup()
    try {
      expect(await navigator!.prefetch("/blog/h")).toMatchObject({ type: "loaded" })
      expect(preloaded).toEqual([])
    } finally {
      none.cleanup()
    }
    const twice = islandSetup(["islands/demo", "islands/demo"])
    try {
      await navigator!.prefetch("/blog/h")
      expect(preloaded).toEqual(["#hamur-chunk/islands/demo"])
    } finally {
      twice.cleanup()
    }
    delete g.__hamur_preload
    const bare = islandSetup(["islands/demo"])
    try {
      expect(await navigator!.prefetch("/blog/h")).toMatchObject({ type: "loaded" })
      expect(preloaded).toEqual(["#hamur-chunk/islands/demo"])
    } finally {
      bare.cleanup()
    }
  })

  test("an island key with CSS adds a prefetch link of its stylesheet; one without adds none", async () => {
    setBuildId("b1")
    const dom = installHead([{ href: "/global.css", scoped: false }])
    const asked: string[] = []
    const { navigator } = setup(
      async (input) => {
        const { pathname } = new URL(input, "http://localhost")
        if (pathname === "/_payloads.json") return listAnswer(["/blog/a"])
        return jsonResponse({
          route: "post",
          data: { post: {} },
          state: {},
          buildId: "b1",
          islandKeys: ["islands/demo", "islands/plain"],
        })
      },
      {
        routes: [page("index", "/"), page("post", "/blog/:slug", true)],
        paths: { ...emptyClientPaths(), payloads: true },
        cssURL: async (key) => (asked.push(key), key === "islands/demo" ? "/demo.css" : undefined),
      },
    )
    await navigator.prefetch("/blog/a")
    await idle()
    expect(asked).toContain("islands/demo")
    expect(asked).toContain("islands/plain")
    expect(dom.hrefs()).toEqual(["/global.css (global)", "prefetch:/demo.css (global)"])
    expect(dom.find("/demo.css").as).toBe("style")
  })

  test("a visible prefetch of a dynamicParams = false route requests no params file; a hover requests it once, and the click none", async () => {
    const realFetch = globalThis.fetch
    const asked: string[] = []
    globalThis.fetch = (async (input: string) => {
      asked.push(String(input))
      return Response.json({ names: ["slug"], sets: Array.from({ length: 100 }, (_, at) => [`p${at}`]) })
    }) as unknown as typeof fetch
    const { showAll, runIdle, hover, cleanup } = islandSetup(undefined, {
      routes: [page("index", "/"), { ...page("post", "/blog/:slug", true), fixedParams: true }],
      fixedParams: createFixedSource("/", "/_hamur/", "b1"),
    })
    try {
      showAll()
      await runIdle()
      expect(asked).toEqual([])
      hover()
      await until(() => asked.length > 0)
      await Bun.sleep(5)
      expect(asked).toEqual(["/_hamur/params/b1/post.json"])
      await navigator!.navigate("/blog/p3")
      expect(asked).toEqual(["/_hamur/params/b1/post.json"])
      expect(location.href).toBe("http://localhost/blog/p3")
    } finally {
      cleanup()
      globalThis.fetch = realFetch
    }
  })
})

describe("ahead of the click", () => {
  afterEach(() => setBuildId(undefined))

  const postFile = (pathname: string) =>
    jsonResponse({ route: "post", data: { post: { from: pathname } }, state: {}, buildId: "b1" })

  /** 100 visible links to `/blog/p<n>` on a server preset build whose `_payloads.json` lists `listed`. */
  function visibleSetup(listed: string[], connection?: object) {
    setBuildId("b1")
    const sent: Array<{ path: string; priority?: RequestPriority }> = []
    const setup = prefetchSetup(connection, {
      paths: { ...emptyClientPaths(), payloads: true },
      fetch: async (input, init) => {
        const { pathname } = new URL(input, "http://localhost")
        sent.push({ path: pathname, ...(init?.priority ? { priority: init.priority } : {}) })
        if (pathname === "/_payloads.json") return listAnswer(listed)
        if (pathname.endsWith("/_payload.json")) return postFile(pathname)
        return routesAnswer({ post: { from: "load" } })
      },
    })
    const files = () => sent.filter(({ path }) => path.endsWith("/_payload.json"))
    return { ...setup, sent, files }
  }

  test("a visible link to a page with a payload file fetches its chunks and the file at low priority and runs no load; one without a file loads chunks only", async () => {
    const { showAll, runIdle, sent, files, cleanup, stats } = visibleSetup(["/blog/p99"])
    try {
      showAll()
      await runIdle()
      expect(stats().chunkLoads).toBeGreaterThanOrEqual(100)
      expect(files()).toEqual([{ path: "/blog/p99/_payload.json", priority: "low" }])
      expect(sent.filter(({ path }) => path.startsWith("/blog/") && !path.endsWith("/_payload.json"))).toEqual([])
    } finally {
      cleanup()
    }
  })

  test("a visible prefetch of three pages that share a part asks for the part once, at low priority", async () => {
    setBuildId("b1")
    const sent: Array<{ path: string; priority?: RequestPriority }> = []
    const { showAll, runIdle, cleanup } = prefetchSetup(undefined, {
      paths: { ...emptyClientPaths(), payloads: true },
      fetch: async (input, init) => {
        const { pathname } = new URL(input, "http://localhost")
        sent.push({ path: pathname, ...(init?.priority ? { priority: init.priority } : {}) })
        if (pathname === "/_payloads.json") return listAnswer(["/blog/p1", "/blog/p2", "/blog/p3"])
        if (pathname.startsWith("/_hamur/payload/")) return new Response(stringify({ tree: [1] }))
        if (pathname.endsWith("/_payload.json"))
          return jsonResponse({
            route: "post",
            data: {},
            parts: { post: "0123456789abcdef" },
            state: {},
            buildId: "b1",
          })
        return routesAnswer({ post: { from: "load" } })
      },
    })
    try {
      showAll()
      await runIdle()
      expect(sent.filter(({ path }) => path.endsWith("/_payload.json"))).toHaveLength(3)
      expect(sent.filter(({ path }) => path.startsWith("/_hamur/payload/"))).toEqual([
        { path: "/_hamur/payload/0123456789abcdef.json", priority: "low" },
      ])
    } finally {
      cleanup()
    }
  })

  test("the 33rd payload file of one page is not fetched, and a navigation starts a new count", async () => {
    const all = Array.from({ length: 100 }, (_, at) => `/blog/p${at}`)
    const { showAll, runIdle, files, cleanup } = visibleSetup(all)
    try {
      showAll()
      await runIdle()
      expect(files()).toHaveLength(32)
      await navigator!.navigate("/plain")
      showAll()
      await runIdle()
      expect(files()).toHaveLength(64)
      expect(new Set(files().map(({ path }) => path)).size).toBe(64)
    } finally {
      cleanup()
    }
  })

  test("a link that leaves the viewport before its turn is not fetched, and is queued again when it comes back", async () => {
    const { anchors, report, showAll, runIdle, idle, cleanup, stats } = prefetchSetup()
    try {
      showAll()
      report([{ isIntersecting: false, target: anchors[0] }])
      expect(idle).toHaveLength(1)
      await runIdle()
      expect(stats().chunkLoads).toBe(99)
      report([{ isIntersecting: true, target: anchors[0] }])
      await runIdle()
      expect(stats().chunkLoads).toBe(100)
    } finally {
      cleanup()
    }
  })

  test("data saver holds visible links back", async () => {
    const { showAll, runIdle, sent, cleanup, stats } = visibleSetup(["/blog/p99"], { saveData: true })
    try {
      showAll()
      await runIdle()
      expect(stats().chunkLoads).toBe(0)
      expect(sent.filter(({ path }) => path.endsWith("/_payload.json"))).toEqual([])
    } finally {
      cleanup()
    }
  })

  test("a payload answer is read once for a prefetch, two navigations and a back", async () => {
    const { requests, updates, navigator } = listSetup(({ pathname }) =>
      pathname === "/_payloads.json"
        ? listAnswer(["/slow"])
        : pathname === "/slow/_payload.json"
          ? jsonResponse({ route: "slow", data: { slow: { from: "file" } }, state: {}, buildId: "b1" })
          : undefined,
    )
    await navigator.prefetch("/slow")
    await navigator.navigate("/slow")
    const first = entry()
    await navigator.navigate("/fast")
    const fast = entry()
    await navigator.navigate("/slow")
    pop("/fast", fast)
    await settle()
    pop("/slow", first)
    await settle()
    expect(sentPaths(requests)).toEqual(["/_payloads.json?_b=b1", "/slow/_payload.json?_b=b1", "/fast"])
    expect(updates.map(({ route }) => route)).toEqual(["slow", "fast", "slow", "fast", "slow"])
    expect(updates.at(-1)?.data).toEqual({ slow: { from: "file" } })
  })

  test("a payload answer of another build drops the held answers", async () => {
    const { requests, navigator } = listSetup(({ pathname }) => {
      if (pathname === "/_payloads.json") return listAnswer(["/slow", "/fast"])
      if (pathname === "/slow/_payload.json")
        return jsonResponse({ route: "slow", data: { slow: { from: "file" } }, state: {}, buildId: "b1" })
      if (pathname === "/fast/_payload.json")
        return jsonResponse({ route: "fast", data: { fast: { from: "file" } }, state: {}, buildId: "b0" })
      return undefined
    })
    await navigator.navigate("/slow")
    await navigator.navigate("/fast")
    await navigator.navigate("/slow")
    expect(sentPaths(requests)).toEqual([
      "/_payloads.json?_b=b1",
      "/slow/_payload.json?_b=b1",
      "/fast/_payload.json?_b=b1",
      "/fast",
      "/slow/_payload.json?_b=b1",
    ])
  })

  test("the URL stays while the data is pending and changes in the commit, before adapter.update", async () => {
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    const seen: string[] = []
    const { navigator } = setup(async () => (await held, routesAnswer({ slow: {} })), {
      adapter: { update: () => void seen.push(location.href) },
    })
    const going = navigator.navigate("/slow")
    await Bun.sleep(5)
    expect(location.href).toBe("http://localhost/")
    release()
    await going
    expect(seen).toEqual(["http://localhost/slow"])
  })
})

describe("history restore", () => {
  /** `/slow` depends on `posts`, `/fast` on `users`. */
  function restoreSetup(extra: Partial<NavigatorOptions> = {}) {
    const answers = setup(
      async (url) =>
        url.startsWith("/slow")
          ? jsonResponse({ routes: { slow: { n: 1 } }, deps: { slow: ["posts"] } })
          : jsonResponse({ routes: { fast: { n: 2 } }, deps: { fast: ["users"] } }),
      extra,
    )
    return { ...answers, paths: () => answers.requests.map(({ url }) => url) }
  }

  test("with staleTime 0, back shows the data the entry showed with no request, and so does forward", async () => {
    const { navigator, updates, paths } = restoreSetup()
    await navigator.navigate("/slow")
    const slow = entry()
    await navigator.navigate("/fast")
    const fast = entry()
    pop("/slow", slow)
    await settle()
    expect(updates.at(-1)).toEqual({ route: "slow", data: { slow: { n: 1 } }, path: "/slow" })
    pop("/fast", fast)
    await settle()
    expect(updates.at(-1)).toEqual({ route: "fast", data: { fast: { n: 2 } }, path: "/fast" })
    expect(paths()).toEqual(["/slow", "/fast"])
  })

  test("after a server function succeeds, back loads", async () => {
    const { navigator, paths } = restoreSetup()
    await navigator.navigate("/slow")
    const slow = entry()
    await navigator.navigate("/fast")
    const fn = Object.assign(async () => "ok", { method: "POST" }) as unknown as Handler<void, string>
    await createActionRunner(fn, { options: () => ({}), refresh: () => navigator.refresh() }).run()
    pop("/slow", slow)
    await settle()
    expect(paths()).toEqual(["/slow", "/fast", "/fast", "/slow"])
  })

  test("after refresh(key) the entries that depend on the key load and the others are restored", async () => {
    const { navigator, paths } = restoreSetup()
    await navigator.navigate("/slow")
    const slow = entry()
    await navigator.navigate("/fast")
    const fast = entry()
    await navigator.refresh("posts")
    pop("/slow", slow)
    await settle()
    pop("/fast", fast)
    await settle()
    expect(paths()).toEqual(["/slow", "/fast", "/slow"])
  })

  test("a page whose shouldRefresh answers true loads on back", async () => {
    const asked: unknown[] = []
    const { navigator, paths } = restoreSetup({
      routes: routes.map((record) =>
        record.name === "slow"
          ? {
              ...record,
              component: async () => ({
                default: "slow",
                shouldRefresh: (args: unknown) => (asked.push(args), true),
              }),
            }
          : record,
      ),
    })
    await navigator.navigate("/slow")
    const slow = entry()
    await navigator.navigate("/fast")
    pop("/slow", slow)
    await settle()
    expect(paths()).toEqual(["/slow", "/fast", "/slow"])
    expect(asked).toContainEqual(expect.objectContaining({ defaultShouldRefresh: false }))
  })

  test("past gcTime back loads", async () => {
    const { navigator, paths } = restoreSetup({ data: { gcTime: 0 } })
    await navigator.navigate("/slow")
    const slow = entry()
    await navigator.navigate("/fast")
    await Bun.sleep(5)
    pop("/slow", slow)
    await settle()
    expect(paths()).toEqual(["/slow", "/fast", "/slow"])
  })
})

test("a page change observes again the dropped links that are still in the document", async () => {
  const { observed, showAll, idle, cleanup } = prefetchSetup()
  try {
    showAll()
    idle.shift()!()
    await navigator!.navigate("/plain")
    expect(observed).toHaveLength(100 + 96)
  } finally {
    cleanup()
  }
})

interface FakeLink {
  tag: string
  rel: string
  href: string
  as: string
  nonce?: string
  attributes: Map<string, string>
  listeners: Map<string, Array<() => void>>
  getAttribute(name: string): string | null
  setAttribute(name: string, value: string): void
  addEventListener(type: string, fn: () => void): void
  before(node: FakeLink): void
  after(node: FakeLink): void
  remove(): void
  fire(type: string): void
}

/** A head of `<link>` elements, enough for the navigator's stylesheet handling. */
function installHead(
  initial: Array<{ href: string; scoped?: boolean; rel?: string; inline?: boolean }>,
  nonce?: string,
) {
  const head: FakeLink[] = []
  const link = (): FakeLink => {
    const node: FakeLink = {
      tag: "link",
      rel: "",
      href: "",
      as: "",
      attributes: new Map(),
      listeners: new Map(),
      getAttribute: (name) =>
        name === "href" || name === "rel" || name === "as" ? node[name] || null : (node.attributes.get(name) ?? null),
      setAttribute: (name, value) => void node.attributes.set(name, value),
      addEventListener: (type, fn) => void node.listeners.set(type, [...(node.listeners.get(type) ?? []), fn]),
      before: (other) => {
        other.remove()
        head.splice(head.indexOf(node), 0, other)
      },
      after: (other) => {
        other.remove()
        head.splice(head.indexOf(node) + 1, 0, other)
      },
      remove: () => {
        if (head.includes(node)) head.splice(head.indexOf(node), 1)
      },
      fire: (type) => {
        for (const fn of node.listeners.get(type) ?? []) fn()
        node.listeners.delete(type)
      },
    }
    return node
  }
  for (const { href, scoped = true, rel = "stylesheet", inline = false } of initial) {
    const node = link()
    if (inline) {
      node.tag = "style"
      node.setAttribute("data-hamur-href", href)
    } else {
      node.rel = rel
      node.href = href
    }
    if (scoped) node.setAttribute("data-hamur-css", "")
    head.push(node)
  }
  const base = document as unknown as Record<string, unknown>
  const matches = (node: FakeLink, selector: string) => {
    if (selector === "link[data-hamur-css], style[data-hamur-css]") return node.attributes.has("data-hamur-css")
    if (selector === 'link[rel="stylesheet"], style[data-hamur-href]')
      return node.rel === "stylesheet" || node.attributes.has("data-hamur-href")
    if (selector === "link[data-hamur-prefetched]") return node.attributes.has("data-hamur-prefetched")
    if (selector === "[data-hamur-scroll-restore]") return false
    if (selector.startsWith("a[")) return false
    const rel = selector.match(/^link\[rel="(\w+)"\]$/)?.[1]
    if (rel) return node.rel === rel
    throw new Error(`unexpected selector ${selector}`)
  }
  Object.defineProperty(globalThis, "document", {
    value: {
      ...base,
      head: { append: (node: FakeLink) => void head.push(node) },
      createElement: (tag: string) => (tag === "link" ? link() : (base.createElement as () => object)()),
      querySelectorAll: (selector: string) =>
        selector === 'meta[property="csp-nonce"]'
          ? nonce
            ? [{ nonce }]
            : []
          : head.filter((node) => matches(node, selector)),
    },
    configurable: true,
    writable: true,
  })
  return {
    head,
    hrefs: () =>
      head.map(
        (node) =>
          `${node.tag === "style" ? "style:" : node.rel === "stylesheet" ? "" : `${node.rel}:`}${node.href || node.attributes.get("data-hamur-href")}${node.attributes.has("data-hamur-css") ? "" : " (global)"}`,
      ),
    find: (href: string) => head.find((node) => node.href === href)!,
  }
}

const CSS: Record<string, string> = {
  root: "/root.css",
  "layout/default": "/layout.css",
  "route/index": "/index.css",
  "route/plain": "/plain.css",
  "route/fast": "/layout.css",
}

function cssNavigator(
  update: (route: string) => void,
  extraRoutes: LazyRoute[] = [],
  cssURL: (key: string) => Promise<string | undefined> = async (key) => CSS[key],
) {
  navigator = makeNavigator({
    root,
    routes: [...routes, ...extraRoutes],
    layouts: { default: async () => ({ default: "layout" }) },
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => update(ctx.route.name) },
    fetch: async () => routesAnswer({ fast: {} }),
    cssURL,
  })
  return navigator
}

const idle = async () => {
  for (let i = 0; i < 5; i++) await Bun.sleep(0)
}

test("a navigation links the target's missing stylesheets in cascade order, waits for them, and removes the old page's after update", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/layout.css" },
    { href: "/index.css" },
    { href: "/head.css", scoped: false },
  ])
  const seen: Array<{ route: string; head: string[] }> = []
  const nav = cssNavigator((route) => void seen.push({ route, head: dom.hrefs() }))
  const done = nav.navigate("/plain")
  await idle()
  expect(dom.hrefs()).toEqual([
    "/global.css (global)",
    "/root.css",
    "/layout.css",
    "/index.css",
    "/plain.css",
    "/head.css (global)",
  ])
  expect(seen).toEqual([])
  dom.find("/root.css").fire("load")
  await idle()
  expect(seen).toEqual([])
  const errors: unknown[] = []
  const original = console.error
  console.error = (...args: unknown[]) => void errors.push(args.join(" "))
  try {
    dom.find("/plain.css").fire("error")
    await done
  } finally {
    console.error = original
  }
  expect(errors).toEqual(["[hamur] The stylesheet /plain.css did not load."])
  expect(seen).toEqual([
    {
      route: "plain",
      head: ["/global.css (global)", "/root.css", "/layout.css", "/index.css", "/plain.css", "/head.css (global)"],
    },
  ])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/plain.css", "/head.css (global)"])
})

test("the stylesheets a navigation links get .nonce from the csp-nonce meta", async () => {
  const dom = installHead(
    [{ href: "/global.css", scoped: false }, { href: "/layout.css" }, { href: "/index.css" }],
    "bWV0YS1ub25jZQ==",
  )
  const done = cssNavigator(() => {}).navigate("/plain")
  await idle()
  for (const href of ["/root.css", "/plain.css"]) {
    expect(dom.find(href).nonce).toBe("bWV0YS1ub25jZQ==")
    dom.find(href).fire("load")
  }
  await done
  expect(dom.find("/layout.css").nonce).toBeUndefined()
})

test("a style prefetch link gets no nonce: default-src governs it, which holds none", async () => {
  const dom = installHead(
    [{ href: "/global.css", scoped: false }, { href: "/root.css" }, { href: "/layout.css" }, { href: "/index.css" }],
    "bWV0YS1ub25jZQ==",
  )
  await cssNavigator(() => {}).prefetch("/plain")
  expect(dom.find("/plain.css").nonce).toBeUndefined()
})

test("a stylesheet a navigation links gets integrity and crossorigin; a style prefetch gets the same crossorigin and no integrity", async () => {
  const integrity: Record<string, string> = { "/root.css": "sha384-cm9vdA==", "/plain.css": "sha384-cGxhaW4=" }
  const subresourceNavigator = () =>
    (navigator = makeNavigator({
      root,
      routes,
      layouts: { default: async () => ({ default: "layout" }) },
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: () => {} },
      fetch: async () => routesAnswer({ fast: {} }),
      cssURL: async (key) => CSS[key],
      subresource: (url) => ({ ...(integrity[url] ? { integrity: integrity[url] } : {}), crossOrigin: "anonymous" }),
    }))
  const prefetched = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  await subresourceNavigator().prefetch("/plain")
  expect(Object.fromEntries(prefetched.find("/plain.css").attributes)).toEqual({ crossorigin: "anonymous" })

  const dom = installHead([{ href: "/global.css", scoped: false }, { href: "/layout.css" }, { href: "/index.css" }])
  const done = subresourceNavigator().navigate("/plain")
  await idle()
  for (const href of ["/root.css", "/plain.css"]) {
    expect(Object.fromEntries(dom.find(href).attributes)).toEqual({
      "data-hamur-css": "",
      integrity: integrity[href],
      crossorigin: "anonymous",
    })
    dom.find(href).fire("load")
  }
  await done
})

test("without the csp-nonce meta the stylesheets a navigation links get no nonce", async () => {
  const dom = installHead([{ href: "/global.css", scoped: false }, { href: "/layout.css" }, { href: "/index.css" }])
  const done = cssNavigator(() => {}).navigate("/plain")
  await idle()
  for (const href of ["/root.css", "/plain.css"]) {
    expect("nonce" in dom.find(href)).toBe(false)
    dom.find(href).fire("load")
  }
  await done
})

test("a stylesheet the document already links is neither added again nor awaited", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  const seen: string[] = []
  const nav = cssNavigator((route) => void seen.push(route))
  await nav.navigate("/fast")
  expect(seen).toEqual(["fast"])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css"])
})

test("a style[data-hamur-href] is the stylesheet with that URL: a navigation adds no link for it and a prefetch skips it", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
    { href: "/plain.css", inline: true },
  ])
  const seen: string[] = []
  const nav = cssNavigator((route) => void seen.push(route))
  await nav.prefetch("/plain")
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/index.css", "style:/plain.css"])
  await nav.navigate("/plain")
  expect(seen).toEqual(["plain"])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "style:/plain.css"])
})

test("leaving a route removes its style[data-hamur-css] like a link; an inlined global sheet stays", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false, inline: true },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css", inline: true },
  ])
  await cssNavigator(() => {}).navigate("/fast")
  expect(dom.hrefs()).toEqual(["style:/global.css (global)", "/root.css", "/layout.css"])
})

test("a stylesheet a navigation adds goes after the document's last route sheet, inlined or linked", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/layout.css", inline: true },
    { href: "/index.css", inline: true },
  ])
  const done = cssNavigator(() => {}).navigate("/plain")
  await idle()
  expect(dom.hrefs()).toEqual([
    "/global.css (global)",
    "/root.css",
    "style:/layout.css",
    "style:/index.css",
    "/plain.css",
  ])
  for (const href of ["/root.css", "/plain.css"]) dom.find(href).fire("load")
  await done
})

test("a navigation that stops removes the stylesheets it added and keeps the page's own", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  const seen: string[] = []
  const hang: LazyRoute = { name: "hang", path: "/hang", children: [], component: () => new Promise(() => {}) }
  const nav = cssNavigator((route) => void seen.push(route), [hang])
  const first = nav.navigate("/plain")
  await idle()
  expect(dom.hrefs()).toContain("/plain.css")
  void nav.navigate("/hang")
  dom.find("/plain.css").fire("load")
  await first
  expect(seen).toEqual([])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/index.css"])
})

test("a stylesheet lookup that fails on a prefetch is not kept: the navigation asks again and links the page's stylesheets", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  let failing = true
  const asked: string[] = []
  const seen: Array<{ route: string; head: string[] }> = []
  const nav = cssNavigator(
    (route) => void seen.push({ route, head: dom.hrefs() }),
    [],
    async (key) => {
      asked.push(key)
      if (failing) throw new TypeError("Failed to fetch dynamically imported module: http://localhost/_hamur/g.js")
      return CSS[key]
    },
  )
  await nav.prefetch("/plain")
  await idle()
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/index.css"])
  failing = false
  const before = asked.filter((key) => key === "route/plain").length
  const done = nav.navigate("/plain")
  await idle()
  expect(asked.filter((key) => key === "route/plain").length).toBe(before + 1)
  dom.find("/plain.css").fire("load")
  await done
  expect(seen).toEqual([
    { route: "plain", head: ["/global.css (global)", "/root.css", "/layout.css", "/index.css", "/plain.css"] },
  ])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/plain.css"])
})

test("a stylesheet lookup that fails during a navigation fails it as a chunk error: no render, and the page keeps its stylesheets", () =>
  quiet(async () => {
    const dom = installHead([
      { href: "/global.css", scoped: false },
      { href: "/root.css" },
      { href: "/layout.css" },
      { href: "/index.css" },
    ])
    const seen: string[] = []
    const nav = cssNavigator(
      (route) => void seen.push(route),
      [],
      async () => {
        throw new TypeError("Failed to fetch dynamically imported module: http://localhost/_hamur/g.js")
      },
    )
    await nav.navigate("/plain")
    expect(seen).toEqual([])
    expect(assigned).toEqual(["http://localhost/plain"])
    expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css", "/index.css"])
  }))

test("a navigation whose stylesheet lookup answers after a newer one started links nothing and keeps the newer one's", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const seen: string[] = []
  const nav = cssNavigator(
    (route) => void seen.push(route),
    [],
    async (key) => {
      if (key === "route/plain") await gate
      return CSS[key]
    },
  )
  const older = nav.navigate("/plain")
  await idle()
  await nav.navigate("/fast")
  expect(seen).toEqual(["fast"])
  release()
  await older
  await idle()
  expect(seen).toEqual(["fast"])
  expect(dom.hrefs()).toEqual(["/global.css (global)", "/root.css", "/layout.css"])
})

test("prefetch adds rel=prefetch as=style for each target stylesheet the document lacks", async () => {
  const dom = installHead([
    { href: "/global.css", scoped: false },
    { href: "/root.css" },
    { href: "/layout.css" },
    { href: "/index.css" },
  ])
  const nav = cssNavigator(() => {})
  await nav.prefetch("/plain")
  await nav.prefetch("/plain")
  expect(dom.hrefs()).toEqual([
    "/global.css (global)",
    "/root.css",
    "/layout.css",
    "/index.css",
    "prefetch:/plain.css (global)",
  ])
  expect(dom.find("/plain.css").as).toBe("style")
})

describe("prefetched preload hints", () => {
  const hero: LazyRoute = {
    ...page("hero", "/hero", true),
    sharedLoader: async () => ({
      load: () => "hero",
      head: (): HeadInput => ({
        link: [
          { rel: "preload", href: "/hero.webp", as: "image", fetchpriority: "high", imagesrcset: "/hero.webp 1x" },
          { rel: "stylesheet", href: "/hero.css" },
          { rel: "modulepreload", href: "/hero.js" },
        ],
      }),
    }),
  }

  function heroNavigator(prefetchPreloadTags: boolean) {
    const dom = installHead([{ href: "/global.css", scoped: false }])
    navigator = makeNavigator({
      root,
      routes: [...routes, hero],
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: () => {} },
      fetch: async () => routesAnswer({}),
      prefetchPreloadTags,
    })
    return { dom, nav: navigator }
  }

  test("a prefetch that ran the loads adds one rel=prefetch link for a head preload, once, and drops fetchpriority and imagesrcset", async () => {
    const { dom, nav } = heroNavigator(true)
    await nav.prefetch("/hero")
    await nav.prefetch("/hero")
    expect(dom.hrefs()).toEqual(["/global.css (global)", "prefetch:/hero.webp (global)"])
    const added = dom.find("/hero.webp")
    expect(added.as).toBe("image")
    expect(added.attributes.has("fetchpriority")).toBe(false)
    expect(added.attributes.has("imagesrcset")).toBe(false)
  })

  test("the next committed navigation removes the hints", async () => {
    const { dom, nav } = heroNavigator(true)
    await nav.prefetch("/hero")
    await nav.navigate("/hero")
    expect(dom.hrefs()).toEqual(["/global.css (global)"])
  })

  test("without app.prefetchPreloadTags a prefetch adds nothing", async () => {
    const { dom, nav } = heroNavigator(false)
    await nav.prefetch("/hero")
    expect(dom.hrefs()).toEqual(["/global.css (global)"])
  })
})

const chunkError = () => new TypeError("Failed to fetch dynamically imported module: http://localhost/_hamur/x.js")

function flaky<T>(value: T, failures: number, error: () => Error = chunkError) {
  const loader = Object.assign(
    async () => {
      if (loader.calls++ < failures) throw error()
      return value
    },
    { calls: 0 },
  )
  return loader
}

interface ChunkSetup {
  component?: () => Promise<{ default?: unknown }>
  layout?: () => Promise<{ default?: unknown }>
  appRoot?: () => Promise<{ default?: unknown }>
  errorPage?: unknown
  onChunkError?: (info: ChunkErrorInfo) => void | Promise<void>
}

function chunkSetup({ component, layout, appRoot, errorPage, onChunkError }: ChunkSetup) {
  const updates: Array<{ route: string; status?: number }> = []
  const chunkErrors: ChunkErrorInfo[] = []
  const appErrors: HamurError[] = []
  const app = testApp()
  app.hooks!.hook("app:chunkError", async (info) => {
    chunkErrors.push(info)
    await onChunkError?.(info)
  })
  app.hooks!.hook("app:error", (error) => void appErrors.push(error))
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("plain", "/plain"),
      { ...page("about", "/about"), ...(component ? { component } : {}) },
    ],
    ...(layout ? { layouts: { default: layout } } : {}),
    ...(appRoot ? { appRoot } : {}),
    errorPage,
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) =>
        void updates.push({ route: ctx.route.name, ...(ctx.tree.error ? { status: ctx.tree.error.status } : {}) }),
    },
  })
  return { updates, chunkErrors, appErrors, navigator }
}

const stamp = () => session.get(RELOAD_KEY)
const seedStamp = (url: string) => session.set(RELOAD_KEY, JSON.stringify({ url, at: Date.now() }))

async function until(done: () => boolean, timeout = 4_000): Promise<void> {
  const end = Date.now() + timeout
  while (!done()) {
    if (Date.now() > end) throw new Error("timed out")
    await Bun.sleep(10)
  }
}

test("a page chunk that fails once is loaded again and the page renders, with no hook, no full load and no stamp", async () => {
  const component = flaky({ default: "about" }, 1)
  const { updates, chunkErrors, navigator } = chunkSetup({ component })
  await navigator.navigate("/about")
  expect(component.calls).toBe(2)
  expect(updates).toEqual([{ route: "about" }])
  expect(chunkErrors).toEqual([])
  expect(assigned).toEqual([])
  expect(stamp()).toBeUndefined()
})

for (const [label, options] of [
  ["page", (load: () => Promise<{ default: unknown }>) => ({ component: load })],
  ["layout", (load: () => Promise<{ default: unknown }>) => ({ layout: load })],
  ["app-root", (load: () => Promise<{ default: unknown }>) => ({ appRoot: load })],
] as const) {
  test(`a ${label} chunk that fails twice calls app:chunkError once, then app:error and a full load, with the stamp written`, () =>
    quiet(async () => {
      const load = flaky({ default: "X" }, 2)
      const { updates, chunkErrors, appErrors, navigator } = chunkSetup({ ...options(load), errorPage: "E" })
      await navigator.navigate("/about")
      expect(load.calls).toBe(2)
      expect(chunkErrors.map(({ stage, reload, url }) => ({ stage, reload, url }))).toEqual([
        { stage: "navigation", reload: true, url: "http://localhost/about" },
      ])
      expect(chunkErrors[0]!.error.message).toContain("Failed to fetch dynamically imported module")
      expect(appErrors).toHaveLength(1)
      expect(assigned).toEqual(["http://localhost/about"])
      expect(updates).toEqual([])
      expect(JSON.parse(stamp()!)).toMatchObject({ url: "http://localhost/about" })
      expect(navigator.get()).toEqual({ state: "idle", pending: false })
    }))
}

test("a feature chunk a page asks for that fails twice calls app:chunkError once, then app:error and a full load, as a route chunk does", () =>
  quiet(async () => {
    const original = FEATURE_CHUNKS.transitions
    const load = flaky(undefined as never, 2)
    FEATURE_CHUNKS.transitions = load as unknown as typeof original
    try {
      const { updates, chunkErrors, appErrors, navigator } = chunkSetup({
        component: async () => ({ default: "about", meta: { pageTransition: { name: "slide" } } }),
        errorPage: "E",
      })
      await navigator.navigate("/about")
      expect(load.calls).toBe(2)
      expect(chunkErrors.map(({ stage, reload, url }) => ({ stage, reload, url }))).toEqual([
        { stage: "navigation", reload: true, url: "http://localhost/about" },
      ])
      expect(chunkErrors[0]!.error.message).toContain("Failed to fetch dynamically imported module")
      expect(appErrors).toHaveLength(1)
      expect(assigned).toEqual(["http://localhost/about"])
      expect(updates).toEqual([])
      expect(JSON.parse(stamp()!)).toMatchObject({ url: "http://localhost/about" })
    } finally {
      FEATURE_CHUNKS.transitions = original
    }
  }))

test("with the stamp for the URL, a feature chunk that fails twice shows the 503 error page with CHUNK_FAILED_MESSAGE", () =>
  quiet(async () => {
    const original = FEATURE_CHUNKS.viewTransitions
    FEATURE_CHUNKS.viewTransitions = flaky(undefined as never, 2) as unknown as typeof original
    try {
      seedStamp("http://localhost/about")
      const { updates, chunkErrors, appErrors, navigator } = chunkSetup({
        component: async () => ({ default: "about", meta: { viewTransition: true } }),
        errorPage: "E",
      })
      await navigator.navigate("/about")
      expect(chunkErrors.map(({ stage, reload }) => ({ stage, reload }))).toEqual([
        { stage: "navigation", reload: false },
      ])
      expect(assigned).toEqual([])
      expect(updates).toEqual([{ route: "error", status: 503 }])
      expect(appErrors.map((error) => [error.status, error.message])).toEqual([[503, CHUNK_FAILED_MESSAGE]])
    } finally {
      FEATURE_CHUNKS.viewTransitions = original
    }
  }))

test('app.chunkErrors "reload-immediate" handles a chunk error of a navigation as "reload" does', () =>
  quiet(async () => {
    setChunkErrors("reload-immediate")
    try {
      const { chunkErrors, navigator } = chunkSetup({ component: flaky({ default: "about" }, 2), errorPage: "E" })
      await navigator.navigate("/about")
      expect(chunkErrors.map(({ stage, reload }) => ({ stage, reload }))).toEqual([
        { stage: "navigation", reload: true },
      ])
      expect(assigned).toEqual(["http://localhost/about"])
    } finally {
      setChunkErrors("reload")
    }
  }))

test('app.chunkErrors "manual" calls app:chunkError with reload false, writes no stamp, loads no document and shows the 503 error page', () =>
  quiet(async () => {
    setChunkErrors("manual")
    try {
      const { updates, chunkErrors, appErrors, navigator } = chunkSetup({
        component: flaky({ default: "about" }, 2),
        errorPage: "E",
      })
      await navigator.navigate("/about")
      expect(chunkErrors.map(({ stage, reload }) => ({ stage, reload }))).toEqual([
        { stage: "navigation", reload: false },
      ])
      expect(assigned).toEqual([])
      expect(stamp()).toBeUndefined()
      expect(updates).toEqual([{ route: "error", status: 503 }])
      expect(appErrors.map((error) => error.status)).toEqual([503])
    } finally {
      setChunkErrors("reload")
    }
  }))

test("a page chunk that fails twice on popstate reloads", () =>
  quiet(async () => {
    const component = flaky({ default: "about" }, 2)
    const { chunkErrors } = chunkSetup({ component })
    pop("/about", { hamurKey: "k", hamurIndex: 1 })
    await until(() => assigned.length > 0)
    expect(assigned).toEqual(["reload"])
    expect(chunkErrors.map(({ reload }) => reload)).toEqual([true])
  }))

test("with the stamp for the URL, the error page shows 503 at the committed target URL and nothing is loaded", () =>
  quiet(async () => {
    seedStamp("http://localhost/about")
    const component = flaky({ default: "about" }, 2)
    const { updates, chunkErrors, appErrors, navigator } = chunkSetup({ component, errorPage: "E" })
    await navigator.navigate("/about#part")
    expect(chunkErrors.map(({ stage, reload, url }) => ({ stage, reload, url }))).toEqual([
      { stage: "navigation", reload: false, url: "http://localhost/about#part" },
    ])
    expect(assigned).toEqual([])
    expect(updates).toEqual([{ route: "error", status: 503 }])
    expect(appErrors.map((error) => [error.status, error.message])).toEqual([
      [503, "A part of the app failed to load. Reload the page to try again."],
    ])
    expect(location.href).toBe("http://localhost/about#part")
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("with the stamp and no error page, the navigation stops idle on the same URL, calling app:error once", () =>
  quiet(async () => {
    seedStamp("http://localhost/about")
    const { updates, chunkErrors, appErrors, navigator } = chunkSetup({ component: flaky({ default: "about" }, 2) })
    await navigator.navigate("/about")
    expect(chunkErrors.map(({ reload }) => reload)).toEqual([false])
    expect(appErrors).toHaveLength(1)
    expect(assigned).toEqual([])
    expect(updates).toEqual([])
    expect(location.href).toBe("http://localhost/")
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("a newer navigation during the retry leaves the older one without hook or full load", () =>
  quiet(async () => {
    const component = flaky({ default: "about" }, 2)
    const { updates, chunkErrors, navigator } = chunkSetup({ component })
    const first = navigator.navigate("/about")
    await until(() => component.calls >= 1)
    await navigator.navigate("/plain")
    await first
    expect(component.calls).toBe(2)
    expect(chunkErrors).toEqual([])
    expect(assigned).toEqual([])
    expect(updates).toEqual([{ route: "plain" }])
  }))

test("a newer navigation during app:chunkError leaves the older one without a full load", () =>
  quiet(async () => {
    let nav: Navigator | undefined
    const { updates, chunkErrors, appErrors, navigator } = chunkSetup({
      component: flaky({ default: "about" }, 2),
      onChunkError: () => nav!.navigate("/plain"),
    })
    nav = navigator
    await navigator.navigate("/about")
    expect(chunkErrors).toHaveLength(1)
    expect(appErrors).toEqual([])
    expect(assigned).toEqual([])
    expect(updates).toEqual([{ route: "plain" }])
  }))

test("a failed prefetch neither retries nor calls the hook nor writes a stamp", async () => {
  const component = flaky({ default: "about" }, 2)
  const { chunkErrors, navigator } = chunkSetup({ component })
  await navigator.prefetch("/about")
  expect(component.calls).toBe(1)
  expect(chunkErrors).toEqual([])
  expect(stamp()).toBeUndefined()
  expect(assigned).toEqual([])
})

test("a page module that throws while it evaluates is not retried and keeps its full load", () =>
  quiet(async () => {
    const component = flaky({ default: "about" }, 2, () => new TypeError("x is not a function"))
    const { chunkErrors, appErrors, navigator } = chunkSetup({ component, errorPage: "E" })
    await navigator.navigate("/about")
    expect(component.calls).toBe(1)
    expect(chunkErrors).toEqual([])
    expect(appErrors).toHaveLength(1)
    expect(assigned).toEqual(["http://localhost/about"])
    expect(stamp()).toBeUndefined()
  }))

test("a sessionStorage that throws on write does not reload", () =>
  quiet(async () => {
    Object.defineProperty(globalThis, "sessionStorage", {
      value: {
        getItem: () => null,
        setItem: () => {
          throw new DOMException("denied", "SecurityError")
        },
      },
      configurable: true,
      writable: true,
    })
    const { chunkErrors, updates, navigator } = chunkSetup({
      component: flaky({ default: "about" }, 2),
      errorPage: "E",
    })
    await navigator.navigate("/about")
    expect(chunkErrors.map(({ reload }) => reload)).toEqual([false])
    expect(assigned).toEqual([])
    expect(updates).toEqual([{ route: "error", status: 503 }])
  }))

function setupInPlace() {
  const updates: Array<{ name: string; query: unknown; hash: string; fullPath: string; data: unknown }> = []
  const requests: string[] = []
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: {
      update: (ctx) =>
        void updates.push({
          name: ctx.route.name,
          query: ctx.route.query,
          hash: ctx.route.hash,
          fullPath: ctx.route.fullPath,
          data: ctx.payload.data,
        }),
    },
    fetch: async (input) => {
      requests.push(input)
      return routesAnswer({ fast: { n: 1 } })
    },
  })
  return { updates, requests, navigator }
}

test("destroy puts the history methods back", () => {
  const { push, replace } = { push: history.pushState, replace: history.replaceState }
  const { navigator } = setupInPlace()
  expect(history.pushState).not.toBe(push)
  navigator.destroy()
  expect(history.pushState).toBe(push)
  expect(history.replaceState).toBe(replace)
})

const attributesOf = (attributes: Record<string, string>) => ({
  attributes,
  getAttribute: (name: string) => attributes[name] ?? null,
  hasAttribute: (name: string) => name in attributes,
  setAttribute: (name: string, value: string) => void (attributes[name] = value),
  removeAttribute: (name: string) => void delete attributes[name],
})
function fakeForm(attributes: Record<string, string>, entries: Array<[string, string | File]> = []): FakeForm {
  const form: FakeForm = { entries, resets: 0, ...attributesOf(attributes), reset: () => void form.resets++ }
  return form
}
const button = (attributes: Record<string, string> = {}, name?: string, value?: string): FakeSubmitter => ({
  ...attributesOf(attributes),
  ...(name ? { name, value } : {}),
})

/** What the browser does on a form submit: the `submit` event bubbles to `document` with its submitter. */
function submitForm(form: FakeForm, submitter: FakeSubmitter | null = null) {
  let prevented = false
  const event = {
    target: form,
    submitter,
    get defaultPrevented() {
      return prevented
    },
    preventDefault: () => void (prevented = true),
  }
  for (const fn of documentListeners.get("submit") ?? []) fn(event as never)
  return event
}

const settle = () => Bun.sleep(5)
const hold = (signal: AbortSignal) =>
  new Promise<Response>((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)))
const actionRoutes = [
  page("index", "/"),
  { ...page("todos", "/todos", true) },
  { ...page("done", "/done", true) },
  page("search", "/search"),
  page("plain", "/plain"),
]

interface Sent {
  url: string
  method: string
  body: unknown
  headers: Headers
  signal: AbortSignal
}
function actionSetup(
  respond: (request: Sent) => Promise<Response> | Response,
  options: Partial<NavigatorOptions> = {},
) {
  const updates: Array<{ route: string; path: string; data: unknown }> = []
  const sent: Sent[] = []
  const states: NavigationState[] = []
  const app = testApp()
  navigator = makeNavigator({
    root,
    routes: actionRoutes,
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    app,
    adapter: {
      update: (ctx) =>
        void updates.push({
          route: ctx.route.name,
          path: `${ctx.url.pathname}${ctx.url.search}`,
          data: ctx.payload.data,
        }),
    },
    fetch: async (input, init = {}) => {
      const request = {
        url: input,
        method: init.method ?? "GET",
        body: init.body,
        headers: new Headers(init.headers),
        signal: init.signal!,
      }
      sent.push(request)
      return respond(request)
    },
    ...options,
  })
  const nav = navigator
  nav.subscribe(() => states.push(nav.get()))
  /** Navigates to /todos and forgets what that sent and painted. */
  const onTodos = async () => {
    await nav.navigate("/todos")
    sent.length = 0
    updates.length = 0
    states.length = 0
  }
  return { updates, sent, states, app, navigator: nav, onTodos }
}

const answer = (value: object, status = 200) => jsonResponse(value, { status })
const dataOr = (action: (request: Sent) => Promise<Response> | Response) => (request: Sent) =>
  request.method === "POST" ? action(request) : routesAnswer({ todos: { items: [] }, done: { items: [] } })
const failure = () => answer({ type: "failure", status: 422, data: { errors: { title: "Required" } } }, 422)

test("a GET form submit navigates (type form) to the form's fields and prevents the default", async () => {
  const { navigator, updates } = actionSetup(() => routesAnswer({}))
  const seen: unknown[] = []
  const state = () => seen.push([navigator.get().to, navigator.get().type])
  expect(submitForm(fakeForm({ action: "/search" }, [["q", "x"]])).defaultPrevented).toBe(true)
  state()
  submitForm(
    fakeForm({ action: "/search#top", "data-hamur-replace": "" }, [
      ["q", "a b"],
      ["f", new File(["1"], "a.txt")],
    ]),
  )
  state()
  submitForm(fakeForm({ action: "/search?old=1", method: "GET" }), button({}, "q", "y"))
  state()
  expect(seen).toEqual([
    ["/search?q=x", "form"],
    ["/search?q=a+b&f=a.txt#top", "form"],
    ["/search?q=y", "form"],
  ])
  await until(() => updates.length > 0)
  expect(updates.map((update) => update.path)).toEqual(["/search?q=y"])
})

test("data-hamur-reload, a target, dialog, text/plain, a GET multipart form, another origin and a page without an action stay native", async () => {
  const { sent, onTodos } = actionSetup(dataOr(failure))
  await onTodos()
  const cases: Array<[FakeForm, FakeSubmitter | null]> = [
    [fakeForm({ method: "post", "data-hamur-reload": "" }), null],
    [fakeForm({ method: "post" }), button({ "data-hamur-reload": "" })],
    [fakeForm({ method: "post", target: "_blank" }), null],
    [fakeForm({ method: "post" }), button({ formtarget: "frame" })],
    [fakeForm({ method: "dialog" }), null],
    [fakeForm({ method: "post", enctype: "text/plain" }), null],
    [fakeForm({ method: "get", enctype: "multipart/form-data" }), null],
    [fakeForm({ method: "post", action: "https://other.test/todos" }), null],
    [fakeForm({ method: "post", action: "/plain" }), null],
  ]
  for (const [form, submitter] of cases) expect(submitForm(form, submitter).defaultPrevented).toBe(false)
  await settle()
  expect(sent).toEqual([])
})

test("a refresh() asked while another is in flight, after its tick, runs once more when it ends, so data a later mutation changed is read", async () => {
  const first = gate()
  let reads = 0
  const { sent, updates, navigator } = actionSetup(() =>
    ++reads === 1
      ? routesAnswer({ todos: { items: ["before"] } })
      : reads === 2
        ? first.promise
        : routesAnswer({ todos: { items: ["after"] } }),
  )
  await navigator.navigate("/todos")
  await settle()
  sent.length = 0
  updates.length = 0
  const running = navigator.refresh()
  await settle()
  const later = navigator.refresh()
  const alsoLater = navigator.refresh()
  expect(alsoLater).toBe(later)
  expect(later).not.toBe(running)
  first.release(routesAnswer({ todos: { items: ["stale"] } }))
  await Promise.all([running, later])
  await settle()
  expect(sent).toHaveLength(2)
  expect(updates.at(-1)!.data).toEqual({ todos: { items: ["after"] } })
})

test("a refresh during a navigation adds no data request; a navigation during a refresh aborts it and its data never commits", async () => {
  let holdData = true
  const { sent, updates, navigator } = actionSetup((request) =>
    holdData && request.url.includes("/todos") ? hold(request.signal) : routesAnswer({ todos: { items: ["fresh"] } }),
  )
  const navigation = navigator.navigate("/todos")
  await settle()
  await navigator.refresh()
  expect(sent).toHaveLength(1)
  holdData = false
  await navigator.navigate("/todos")
  await navigation
  holdData = true
  sent.length = 0
  updates.length = 0
  const refreshing = navigator.refresh()
  await settle()
  await navigator.navigate("/plain")
  await refreshing
  expect(sent[0]!.signal.aborted).toBe(true)
  expect(updates.map((u) => u.route)).toEqual(["plain"])
})

describe("the navigator's refresh and shallow navigation load when asked, without the entry installing them", () => {
  /** Counts the loads of `name`'s chunk while `run` runs. */
  async function counted(name: "refresh" | "shallow", run: (loads: () => number) => Promise<void>): Promise<void> {
    const original = FEATURE_CHUNKS[name]
    let loads = 0
    FEATURE_CHUNKS[name] = (() => (loads++, original())) as never
    try {
      await run(() => loads)
    } finally {
      FEATURE_CHUNKS[name] = original as never
    }
  }

  test("refresh() loads the refresh chunk once and runs the page's loads, as with the feature installed", () =>
    counted("refresh", async (loads) => {
      const { sent, updates, onTodos, navigator } = actionSetup(() => routesAnswer({ todos: { items: ["fresh"] } }), {
        features: { refresh: undefined },
      })
      await onTodos()
      expect(loads()).toBe(0)
      await navigator.refresh()
      expect(loads()).toBe(1)
      expect(sent).toHaveLength(1)
      expect(updates.at(-1)!.data).toEqual({ todos: { items: ["fresh"] } })
      await navigator.refresh()
      expect(loads()).toBe(1)
      expect(sent).toHaveLength(2)
    }))

  test("refresh(key) loads the chunk and re-runs only the routes on screen with that dependency", () =>
    counted("refresh", async (loads) => {
      const { requests, navigator } = setup(async () => routesAnswer({ slow: {} }), {
        features: { refresh: undefined },
      })
      await navigator.navigate("/slow")
      requests.length = 0
      await navigator.refresh("nothing-depends-on-this")
      expect(loads()).toBe(1)
      expect(requests).toHaveLength(0)
    }))

  test("navigate(to, { shallow: true }) loads the shallow chunk and updates the page on screen with no request", () =>
    counted("shallow", async (loads) => {
      const { updates, requests, navigator } = setup(async () => routesAnswer({}), { features: { shallow: undefined } })
      await navigator.navigate("/plain")
      requests.length = 0
      await navigator.navigate("/plain?tab=2", { shallow: true })
      expect(loads()).toBe(1)
      expect(requests).toEqual([])
      expect(updates.at(-1)).toEqual({ route: "plain", data: {}, path: "/plain" })
      expect(navigator.currentRoute.fullPath).toBe("/plain?tab=2")
    }))

  test("a shallow chunk that fails to load loads the URL as a document", () =>
    quiet(async () => {
      const original = FEATURE_CHUNKS.shallow
      FEATURE_CHUNKS.shallow = flaky(undefined as never, 2) as unknown as typeof original
      try {
        const { navigator } = setup(async () => routesAnswer({}), { features: { shallow: undefined } })
        await navigator.navigate("/plain")
        await navigator.navigate("/plain?tab=2", { shallow: true })
        expect(assigned).toEqual(["http://localhost/plain?tab=2"])
      } finally {
        FEATURE_CHUNKS.shallow = original
      }
    }))
})

test('revalidation is "loading" on the state while refresh() runs, and absent once it ends or is aborted', async () => {
  let holdData = false
  const { states, navigator, onTodos } = actionSetup((request) =>
    holdData ? hold(request.signal) : routesAnswer({ todos: {} }),
  )
  await onTodos()
  await navigator.refresh()
  expect(states).toEqual([
    { state: "idle", revalidation: "loading", pending: false },
    { state: "idle", pending: false },
  ])
  states.length = 0
  holdData = true
  const refreshing = navigator.refresh()
  await settle()
  expect(navigator.get()).toEqual({ state: "idle", revalidation: "loading", pending: false })
  holdData = false
  await navigator.navigate("/plain")
  await refreshing
  expect(states.at(-1)).toEqual({ state: "idle", pending: false })
  expect(states.some((s) => s.state === "loading" && s.revalidation)).toBe(false)
})

test.each([
  ["a shallow navigation", (nav: Navigator) => nav.navigate("/todos?x=1", { shallow: true })],
  ["a hash navigation on the page", (nav: Navigator) => nav.navigate("/todos#b")],
  ["back to a hash entry of the page", async () => pop("/todos#a", hashEntry)],
] as const)("%s that aborts a refresh() clears its revalidation state", async (_name, interrupt) => {
  const { sent, navigator } = actionSetup((request) =>
    sent.length > 1 ? hold(request.signal) : routesAnswer({ todos: {} }),
  )
  await navigator.navigate("/todos#a")
  hashEntry = history.state
  await navigator.navigate("/todos")
  const refreshing = navigator.refresh()
  await settle()
  expect(navigator.get()).toEqual({ state: "idle", revalidation: "loading", pending: false })
  await interrupt(navigator)
  await refreshing
  await settle()
  expect(sent.at(-1)!.signal.aborted).toBe(true)
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
})
let hashEntry: unknown

test("enhance: onSubmit sees the form data and the submitter, and cancel() stops the handler call", async () => {
  const { onTodos } = actionSetup(dataOr(failure))
  await onTodos()
  const seen: unknown[] = []
  const calls: Array<[Record<string, unknown>, string]> = []
  let cancelNext = true
  const listeners: Array<(event: unknown) => void> = []
  const form = Object.assign(fakeForm({ method: "post" }, [["title", "t"]]), {
    addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
    removeEventListener: () => void listeners.splice(0),
  })
  const submit = (submitter: FakeSubmitter | null = null) => {
    const event = {
      target: form,
      submitter,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of listeners) fn(event)
    return event
  }
  const stop = enhance(form as never, {
    onSubmit: ({ formData, submitter, cancel }) => {
      seen.push([formData.get("title"), (submitter as FakeSubmitter | null)?.name])
      formData.append("extra", "1")
      if (cancelNext) cancel()
    },
    call: async (input, formData) => (calls.push([input, new URLSearchParams(formData as never).toString()]), true),
  })
  expect(form.attributes["data-hamur-form"]).toBe("")
  expect(submit(button({}, "go", "1")).defaultPrevented).toBe(true)
  await settle()
  expect(calls).toEqual([])
  cancelNext = false
  submit(button({}, "go", "1"))
  await settle()
  expect(seen).toEqual([
    ["t", "go"],
    ["t", "go"],
  ])
  expect(calls).toEqual([[{ title: "t", go: "1", extra: "1" }, "title=t&go=1&extra=1"]])
  stop()
  expect(form.attributes["data-hamur-form"]).toBeUndefined()
  submit()
  await settle()
  expect(calls).toHaveLength(1)
})

const gate = () => {
  let release!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => (release = resolve))
  return { promise, release }
}
const fnState: { restore?: () => void } = {}
afterEach(() => {
  fnState.restore?.()
  fnState.restore = undefined
})
interface FnSent {
  url: string
}
/** The server function stub fetches with the global `fetch`; this answers it. */
function stubFetch(respond: (request: FnSent) => Promise<Response> | Response): FnSent[] {
  const calls: FnSent[] = []
  const original = globalThis.fetch
  globalThis.fetch = (async (input: string) => {
    const request = { url: String(input) }
    calls.push(request)
    return respond(request)
  }) as typeof fetch
  fnState.restore = () => void (globalThis.fetch = original)
  return calls
}
const fnValue = (value: unknown) =>
  new Response(stringify({ value }), { headers: { "content-type": "application/json", "x-hamur-fn": "value" } })
const addTodo = serverFunctionStub<string, string>("0123456789abcdef", {
  method: "POST",
  url: "/_hamur/fn/0123456789abcdef",
})

test("a route middleware that awaits a call does not deadlock the navigation", async () => {
  const updates: string[] = []
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/", true),
      {
        ...page("fast", "/fast", true),
        component: async () => ({
          default: "fast",
          meta: { middleware: [async () => void (await addTodo("x"))] },
        }),
      },
    ],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.route.path) },
    fetch: async () => routesAnswer({ index: {}, fast: {} }),
  })
  stubFetch(() => fnValue("ok"))
  const outcome = await Promise.race([
    navigator.navigate("/fast").then(() => "done"),
    Bun.sleep(1000).then(() => "stuck"),
  ])
  await settle()
  expect(outcome).toBe("done")
  expect(updates.length > 0 && updates.every((path) => path === "/fast")).toBe(true)
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
})

test("enhance with call: a submit posts nothing to the navigator, hands formToObject of the fields to call after onSubmit, honours cancel(), resets a data-hamur-reset form after a success and stops with the cleanup", async () => {
  const { sent, onTodos } = actionSetup(dataOr(() => answer({ type: "success", status: 200 })))
  await onTodos()
  const listeners: Array<(event: unknown) => void> = []
  const form = Object.assign(
    fakeForm({ method: "post", "data-hamur-reset": "" }, [
      ["title", "x"],
      ["n:qty", "2"],
    ]),
    {
      addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
      removeEventListener: (_type: string, fn: (event: unknown) => void) =>
        void listeners.splice(listeners.indexOf(fn), 1),
    },
  )
  const calls: unknown[] = []
  const seen: string[] = []
  let ok = true
  let cancel = false
  const stop = enhance(form as never, {
    onSubmit: (args) => {
      seen.push(String(args.formData.get("title")))
      if (cancel) args.cancel()
    },
    call: async (input) => (calls.push(input), ok),
  })
  const submit = () => {
    const event = {
      target: form,
      submitter: null,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of [...listeners]) fn(event)
    for (const fn of documentListeners.get("submit") ?? []) fn(event as never)
    return event
  }
  expect(submit().defaultPrevented).toBe(true)
  await settle()
  expect([calls, seen, form.resets, sent.length]).toEqual([[{ title: "x", qty: 2 }], ["x"], 1, 0])
  ok = false
  submit()
  await settle()
  expect([calls.length, form.resets]).toEqual([2, 1])
  cancel = true
  submit()
  await settle()
  expect(calls).toHaveLength(2)
  stop()
  expect(listeners).toHaveLength(0)
})

test("enhance with call leaves a submit whose submitter has formaction or formmethod to the navigator and the browser, and hands call the FormData too", async () => {
  const listeners: Array<(event: unknown) => void> = []
  const form = Object.assign(fakeForm({ method: "post" }, [["title", "x"]]), {
    addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
    removeEventListener() {},
  })
  const calls: unknown[][] = []
  enhance(form as never, { call: async (...args) => (calls.push(args), true) })
  const fire = (submitter: unknown) => {
    const event = {
      target: form,
      submitter,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of listeners) fn(event)
    return event.defaultPrevented
  }
  expect(fire({ hasAttribute: (name: string) => name === "formaction" })).toBe(false)
  expect(fire({ hasAttribute: (name: string) => name === "formmethod" })).toBe(false)
  expect(calls).toHaveLength(0)
  expect(fire({ hasAttribute: () => false })).toBe(true)
  await settle()
  expect(calls).toHaveLength(1)
  expect(calls[0]![1]).toBeInstanceOf(FormData)
})

test("enhance with call sets data-pending from submit until call ends, on a success, a false, a rejection and a throw, and keeps it while a second submit runs", async () => {
  const listeners: Array<(event: unknown) => void> = []
  const form = Object.assign(fakeForm({ method: "post" }, [["title", "x"]]), {
    addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
    removeEventListener() {},
  })
  const runs: Array<Record<"end" | "fail" | "no", () => void>> = []
  let mode: "settle" | "throw" = "settle"
  enhance(form as never, {
    call: () => {
      if (mode === "throw") throw new Error("sync")
      return new Promise<boolean>((resolve, reject) =>
        runs.push({ end: () => resolve(true), fail: () => reject(new Error("no")), no: () => resolve(false) }),
      )
    },
  })
  const submit = () => {
    const event = {
      target: form,
      submitter: null,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of listeners) fn(event)
  }
  const pending = () => "data-pending" in form.attributes
  expect(pending()).toBe(false)
  const end = async (how: "end" | "fail" | "no") => {
    runs.shift()![how]()
    await settle()
  }
  for (const how of ["end", "no", "fail"] as const) {
    submit()
    expect([how, pending()]).toEqual([how, true])
    await end(how)
    expect([how, pending()]).toEqual([how, false])
  }
  submit()
  submit()
  await end("end")
  expect(pending()).toBe(true)
  await end("end")
  expect(pending()).toBe(false)
  mode = "throw"
  submit()
  await settle()
  expect(pending()).toBe(false)
})

test("enhance with call focuses the first invalid field of its own form only after a failure with issues, not after a success, another failure or a redirect", async () => {
  const listeners: Array<(event: unknown) => void> = []
  const focused: string[] = []
  const elsewhere = { focus: () => void focused.push("elsewhere") }
  const form = Object.assign(fakeForm({ method: "post" }, [["title", "x"]]), {
    addEventListener: (_type: string, fn: (event: unknown) => void) => void listeners.push(fn),
    removeEventListener() {},
    querySelector: () => ({ focus: () => void focused.push("own") }),
    ownerDocument: { querySelector: () => elsewhere, addEventListener() {}, removeEventListener() {} },
  })
  let outcome: boolean | "invalid" = true
  enhance(form as never, { call: async () => outcome })
  const submit = async () => {
    const event = {
      target: form,
      submitter: null,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }
    for (const fn of listeners) fn(event)
    await settle()
  }
  await submit()
  outcome = false
  await submit()
  await Bun.sleep(300)
  expect(focused).toEqual([])
  outcome = "invalid"
  await submit()
  await until(() => focused.length > 0)
  expect(focused).toEqual(["own"])
})

test("data-pending is left off a form the navigator does not mark as Hamur's", async () => {
  const { onTodos } = actionSetup(dataOr((request) => hold(request.signal)))
  await onTodos()
  const form = fakeForm({ method: "post" }, [["title", "x"]])
  submitForm(form)
  await settle()
  expect("data-pending" in form.attributes).toBe(false)
})

test("a refresh(key) whose load fails shows the error page and ends; on the error page it does nothing", () =>
  quiet(async () => {
    let down = false
    let runs = 0
    const updates: string[] = []
    const load = ({ depends }: { depends(...keys: string[]): void }) => {
      depends("dash")
      runs++
      if (down) throw createError({ status: 503, message: "Down" })
      return { v: runs }
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), { ...page("dash", "/dash"), hasLoader: true, sharedLoader: async () => ({ load }) }],
      errorPage: "E",
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (ctx) => void updates.push(ctx.route.name) },
    })
    await navigator.navigate("/dash")
    down = true
    await navigator.refresh("dash")
    await settle()
    expect(runs).toBe(2)
    expect(updates.at(-1)).toBe("error")
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
    await navigator.refresh("dash")
    expect(runs).toBe(2)
  }))

test("a refresh(key) while a navigation loads re-runs the route that commits with that key, so its older data does not stay", () =>
  quiet(async () => {
    let runs = 0
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const updates: unknown[] = []
    const load = async ({ depends }: { depends(...keys: string[]): void }) => {
      depends("dash")
      const run = ++runs
      if (run === 1) await gate
      return { v: run }
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), { ...page("dash", "/dash"), hasLoader: true, sharedLoader: async () => ({ load }) }],
      errorPage: "E",
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (ctx) => void updates.push(ctx.payload.data) },
    })
    const navigating = navigator.navigate("/dash")
    for (let tick = 0; runs === 0 && tick < 500; tick++) await new Promise((resolve) => setTimeout(resolve, 1))
    const refreshed = navigator.refresh("dash")
    release()
    await navigating
    await refreshed
    await settle()
    expect(runs).toBe(2)
    expect(JSON.stringify(updates.at(-1))).toContain('"v":2')
  }))

describe("back and forward between two queries of one page", () => {
  function paged(extra: Partial<NavigatorOptions> = {}) {
    const updates: unknown[] = []
    const runs: string[] = []
    const load = ({ url }: { url: URL }) => {
      const page = url.searchParams.get("page") ?? "1"
      runs.push(page)
      return { page }
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), { ...page("list", "/list"), hasLoader: true, sharedLoader: async () => ({ load }) }],
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (ctx) => void updates.push(ctx.payload.data) },
      ...extra,
    })
    return { navigator, updates, runs }
  }

  test("back and forward show the data of the entry they land on with no load, at staleTime 0", async () => {
    const { navigator, updates, runs } = paged()
    await navigator.navigate("/list")
    const first = entry()
    await navigator.navigate("/list?page=2")
    const second = entry()
    pop("/list", first)
    await settle()
    expect(JSON.stringify(updates.at(-1))).toContain('"page":"1"')
    pop("/list?page=2", second)
    await settle()
    expect(JSON.stringify(updates.at(-1))).toContain('"page":"2"')
    expect(runs).toEqual(["1", "2"])
  })

  test("back and forward show the cached data of the entry within staleTime", async () => {
    const { navigator, updates, runs } = paged({ data: { staleTime: 60_000 } })
    await navigator.navigate("/list")
    const first = entry()
    await navigator.navigate("/list?page=2")
    const second = entry()
    pop("/list", first)
    await settle()
    expect(JSON.stringify(updates.at(-1))).toContain('"page":"1"')
    pop("/list?page=2", second)
    await settle()
    expect(JSON.stringify(updates.at(-1))).toContain('"page":"2"')
    expect(runs).toEqual(["1", "2"])
  })

  test("back after a shallow navigation, and forward again, run no load", async () => {
    const { navigator, updates, runs } = paged()
    await navigator.navigate("/list")
    const first = entry()
    await navigator.navigate("/list?page=2", { shallow: true })
    const second = entry()
    pop("/list", first)
    await settle()
    pop("/list?page=2", second)
    await settle()
    expect(runs).toEqual(["1"])
    expect(updates.every((data) => JSON.stringify(data).includes('"page":"1"'))).toBe(true)
  })
})

describe("the head of a load file", () => {
  function headSetup(routes: LazyRoute[], errorPage?: unknown) {
    const pushed: HeadInput[] = []
    const layers: Array<string | undefined> = []
    const disposed: HeadInput[] = []
    const updates: string[] = []
    const requests: string[] = []
    let applied = 0
    const app = testApp({
      head: {
        push: (input, options) => (
          pushed.push(input),
          layers.push(options?.layer),
          { patch() {}, dispose: () => void disposed.push(input) }
        ),
        render: () => ({ title: "", head: "", htmlAttrs: "", bodyAttrs: "" }) as unknown as ReturnType<Head["render"]>,
        apply: () => void applied++,
      },
    })
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), ...routes],
      errorPage,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      app,
      adapter: { update: (ctx) => void updates.push(`${ctx.route.name}:${pushed.length - disposed.length}`) },
      fetch: async (input) => (requests.push(input), routesAnswer({})),
    })
    return { navigator, pushed, layers, disposed, updates, requests, applied: () => applied }
  }

  test("a navigation pushes the head of the load's data before adapter.update, without a request, and the next one replaces it", () =>
    quiet(async () => {
      let loads = 0
      const heads: unknown[] = []
      const post = {
        ...page("post", "/blog/:slug"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: ({ params }: { params: Record<string, string | string[]> }) => (
            loads++,
            { title: `Post ${params.slug}` }
          ),
          head: ({ data }: { data: { title: string } }) => (
            heads.push(data),
            { title: data.title, seo: { description: "d" } }
          ),
        }),
      }
      const { navigator, pushed, disposed, updates, requests, applied } = headSetup([post])
      await navigator.navigate("/blog/a")
      expect(loads).toBe(1)
      expect(heads).toEqual([{ title: "Post a" }])
      expect(pushed).toEqual([{ title: "Post a", meta: [{ name: "description", content: "d" }] }])
      expect(updates).toEqual(["post:1"])
      expect(requests).toEqual([])
      expect(applied()).toBeGreaterThan(0)
      await navigator.navigate("/blog/b")
      expect(loads).toBe(2)
      expect(pushed.map((input) => input.title)).toEqual(["Post a", "Post b"])
      expect(disposed.map((input) => input.title)).toEqual(["Post a"])
      expect(requests).toEqual([])
    }))

  test("the entries of a load head go in the route layer", () =>
    quiet(async () => {
      const post = {
        ...page("post", "/blog/:slug"),
        hasLoader: true,
        sharedLoader: async () => ({ load: () => 1, head: () => ({ title: "Post" }) }),
      }
      const { navigator, layers } = headSetup([post])
      await navigator.navigate("/blog/a")
      expect(layers).toEqual(["route"])
    }))

  test("a page without a head export pushes nothing and drops the previous page's head", () =>
    quiet(async () => {
      const withHead = {
        ...page("a", "/a"),
        hasLoader: true,
        sharedLoader: async () => ({ load: () => 1, head: () => ({ title: "A" }) }),
      }
      const plain = { ...page("b", "/b"), hasLoader: true, sharedLoader: async () => ({ load: () => 2 }) }
      const { navigator, pushed, disposed } = headSetup([withHead, plain])
      await navigator.navigate("/a")
      await navigator.navigate("/b")
      expect(pushed.map((input) => input.title)).toEqual(["A"])
      expect(disposed.map((input) => input.title)).toEqual(["A"])
    }))

  const queryPage = (counter: { loads: number }) => ({
    ...page("p", "/p"),
    hasLoader: true,
    sharedLoader: async () => ({
      load: () => ({ n: ++counter.loads }),
      head: ({ data, url }: { data: { n: number }; url: URL }) => ({
        title: `n${data.n} x${url.searchParams.get("x") ?? ""}`,
      }),
    }),
  })

  test("router.refresh re-runs head with the new data and replaces the entries", () =>
    quiet(async () => {
      const counter = { loads: 0 }
      const { navigator, pushed, disposed } = headSetup([queryPage(counter)])
      await navigator.navigate("/p")
      await navigator.refresh()
      expect(counter.loads).toBe(2)
      expect(pushed.map((input) => input.title)).toEqual(["n1 x", "n2 x"])
      expect(disposed.map((input) => input.title)).toEqual(["n1 x"])
    }))

  test("a query-only shallow update re-runs head with the data on screen and the new query", () =>
    quiet(async () => {
      const counter = { loads: 0 }
      const { navigator, pushed, disposed } = headSetup([queryPage(counter)])
      await navigator.navigate("/p")
      await navigator.navigate("/p?x=1", { shallow: true })
      expect(counter.loads).toBe(1)
      expect(pushed.map((input) => input.title)).toEqual(["n1 x", "n1 x1"])
      expect(disposed.map((input) => input.title)).toEqual(["n1 x"])
    }))

  test("a head of a layout route runs with the data the layout kept, outermost first", () =>
    quiet(async () => {
      const seen: string[] = []
      const parent = {
        ...page("blog", "/blog"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: () => "B",
          head: ({ data }: { data: string }) => (seen.push(`blog ${data}`), { title: "Blog" }),
        }),
        children: [
          {
            ...page("post", "/blog/:slug"),
            hasLoader: true,
            sharedLoader: async () => ({
              load: async ({ parent }: { parent(): Promise<string> }) => `${await parent()}P`,
              head: ({ data }: { data: string }) => (seen.push(`post ${data}`), { title: data }),
            }),
          },
        ],
      }
      const { navigator, pushed } = headSetup([parent])
      await navigator.navigate("/blog/a")
      expect(seen).toEqual(["blog B", "post BP"])
      expect(pushed.map((input) => input.title)).toEqual(["Blog", "BP"])
    }))

  test("a throwing head shows the error page and leaves the previous head out", () =>
    quiet(async () => {
      const bad = {
        ...page("bad", "/bad"),
        hasLoader: true,
        sharedLoader: async () => ({
          load: () => 1,
          head: () => {
            throw createError({ status: 500, message: "no head" })
          },
        }),
      }
      const { navigator, updates, pushed } = headSetup([bad], "E")
      await navigator.navigate("/bad")
      expect(updates.at(-1)?.startsWith("error")).toBe(true)
      expect(pushed.every((input) => input.title?.startsWith("500"))).toBe(true)
    }))
})

describe("the router API", () => {
  const users: LazyRoute[] = [
    page("index", "/"),
    {
      ...page("users", "/users"),
      children: [page("users-id", "/users/:id"), page("users-files", "/users/:id/files/**:path?")],
    },
    page("plain", "/plain"),
    page("login", "/login"),
    page("fast", "/fast", true),
  ]

  function routerSetup(
    options: { baseURL?: string; errorPage?: unknown; respond?: (url: string) => Response; app?: AppContext } = {},
  ) {
    const updates: string[] = []
    const requests: string[] = []
    const errors: Array<{ source: string; status: number }> = []
    const app = options.app ?? testApp()
    app.hooks!.hook("app:error", (error, info) => void errors.push({ source: info.source, status: error.status }))
    navigator = makeNavigator({
      root,
      routes: users,
      baseURL: options.baseURL ?? "/",
      payload: { route: "index", data: {} },
      route: {
        name: "index",
        path: "/",
        fullPath: "/",
        params: {},
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      app,
      ...(options.errorPage === undefined ? {} : { errorPage: options.errorPage }),
      adapter: { update: (ctx) => void updates.push(ctx.route.fullPath) },
      fetch: async (input) => {
        requests.push(input)
        return options.respond?.(input) ?? routesAnswer({ fast: {} })
      },
    })
    return { navigator, updates, requests, errors, app }
  }

  const quiet = async (run: () => Promise<void>) => {
    const original = console.error
    console.error = () => {}
    try {
      await run()
    } finally {
      console.error = original
    }
  }

  test("push is navigate", async () => {
    const { navigator, updates } = routerSetup()
    await navigator.push("/users/7")
    expect(updates).toEqual(["/users/7"])
    expect(entry().hamurIndex).toBe(1)
  })

  test("go(n) is history.go(n)", () => {
    const { navigator } = routerSetup()
    navigator.go(-2)
    navigator.go(1)
    expect(goes).toEqual([-2, 1])
  })

  test("resolve gives href, path, name, params, query and hash without navigating", () => {
    const { navigator, updates } = routerSetup({ baseURL: "/app/" })
    expect(
      navigator.resolve({ name: "users-id", params: { id: 1 as never }, query: { tab: "a" }, hash: "top" }),
    ).toEqual({
      href: "/app/users/1?tab=a#top",
      path: "/users/1",
      name: "users-id",
      params: { id: "1" },
      query: { tab: "a" },
      hash: "#top",
    })
    expect(navigator.resolve("/app/users/2/files/a/b?x=1&x=2")).toEqual({
      href: "/app/users/2/files/a/b?x=1&x=2",
      path: "/users/2/files/a/b",
      name: "users-files",
      params: { id: "2", path: ["a", "b"] },
      query: { x: ["1", "2"] },
      hash: "",
    })
    expect(navigator.resolve("/app/nope")).toEqual({
      href: "/app/nope",
      path: "/nope",
      params: {},
      query: {},
      hash: "",
    })
    expect(() => navigator.resolve({ name: "missing" } as never)).toThrow(
      diagnostic("HAMUR_E3040", 'No route named "missing"'),
    )
    expect(() => navigator.resolve({ name: "users-id" } as never)).toThrow('Route "users-id" needs the param "id"')
    expect(updates).toEqual([])
  })

  test("beforeEach runs after middleware for each navigation in registration order; false cancels and keeps URL, page and an idle state", async () => {
    const { navigator, updates, requests } = routerSetup()
    const calls: string[] = []
    const remove = navigator.beforeEach((to, from) => void calls.push(`a ${from.path}→${to.path}`))
    navigator.beforeEach((to) => (calls.push(`b ${to.path}`), to.path !== "/fast"))
    await navigator.navigate("/plain")
    await navigator.navigate("/fast")
    expect(calls).toEqual(["a /→/plain", "b /plain", "a /plain→/fast", "b /fast"])
    expect(location.href).toBe("http://localhost/plain")
    expect(updates).toEqual(["/plain"])
    expect(requests).toEqual([])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
    remove()
    await navigator.navigate("/login")
    expect(calls.at(-1)).toBe("b /login")
    expect(calls.filter((call) => call.startsWith("a"))).toHaveLength(2)
  })

  test("beforeEach redirects with an href or a named location, and a loop between guards ends on the error page with the loop message", () =>
    quiet(async () => {
      const { navigator, updates } = routerSetup({ errorPage: "E" })
      navigator.beforeEach((to) =>
        to.path === "/fast" ? "/login" : to.path === "/plain" ? { name: "users-id", params: { id: "3" } } : undefined,
      )
      await navigator.navigate("/fast")
      expect(location.href).toBe("http://localhost/login")
      await navigator.navigate("/plain")
      expect(location.href).toBe("http://localhost/users/3")
      expect(updates).toEqual(["/login", "/users/3"])
      const loop = makeNavigator({
        root,
        routes: users,
        baseURL: "/",
        payload: {},
        errorPage: "E",
        adapter: {
          update: (ctx) =>
            void updates.push(`${ctx.route.name} ${(ctx.payload.error as { message?: string } | undefined)?.message}`),
        },
      })
      loop.beforeEach((to) => (to.path === "/plain" ? "/login" : to.path === "/login" ? "/plain" : undefined))
      await loop.navigate("/plain")
      expect(updates.at(-1)).toBe('error Redirect loop: "/plain" was reached twice in one navigation')
      expect(loop.get()).toEqual({ state: "idle", pending: false })
      loop.destroy()
    }))

  test("a guard that throws shows the error page, calls onError and app:error once, and leaves the state idle", () =>
    quiet(async () => {
      const { navigator, updates, errors } = routerSetup({ errorPage: "E" })
      const seen: Array<[number, string | undefined]> = []
      navigator.onError((error, to) => void seen.push([error.status, to?.path]))
      navigator.beforeEach(() => {
        throw createError({ status: 403, message: "no" })
      })
      await navigator.navigate("/plain")
      expect(updates).toEqual(["/plain"])
      expect(seen).toEqual([[403, "/plain"]])
      expect(errors).toEqual([{ source: "navigation", status: 403 }])
      expect(navigator.get()).toEqual({ state: "idle", pending: false })
    }))

  test("a guard still pending when a newer navigation starts neither commits nor redirects, and afterEach reports it superseded", async () => {
    const { navigator, updates } = routerSetup()
    let release!: (value: string | boolean) => void
    navigator.beforeEach((to) =>
      to.path === "/plain" ? new Promise<string | boolean>((resolve) => (release = resolve)) : true,
    )
    const after: Array<[string, string, string | undefined]> = []
    navigator.afterEach((to, from, failure) => void after.push([to.path, from.path, failure?.type]))
    const first = navigator.navigate("/plain")
    await until(() => release !== undefined)
    expect(navigator.get().state).toBe("loading")
    await navigator.navigate("/users/5")
    release("/login")
    await first
    expect(updates).toEqual(["/users/5"])
    expect(location.href).toBe("http://localhost/users/5")
    expect(after).toEqual([
      ["/plain", "/", "superseded"],
      ["/users/5", "/", undefined],
    ])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("a guard that cancels a pop restores the URL with history.go", async () => {
    const { navigator, updates } = routerSetup()
    await navigator.navigate("/plain")
    navigator.beforeEach((to) => to.path !== "/")
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await until(() => goes.length === 1)
    expect(goes).toEqual([1])
    expect(updates).toEqual(["/plain"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("afterEach runs once per committed navigation and once with cancelled for a cancelled one; never for a hash-only navigate or refresh()", async () => {
    const { navigator } = routerSetup()
    const after: Array<[string, string, string | undefined]> = []
    const guards: string[] = []
    navigator.afterEach((to, from, failure) => void after.push([to.fullPath, from.fullPath, failure?.type]))
    navigator.beforeEach((to) => (guards.push(to.path), to.path !== "/login"))
    await navigator.navigate("/fast")
    await navigator.navigate("/fast#x")
    await navigator.refresh()
    await navigator.navigate("/login")
    expect(after).toEqual([
      ["/fast", "/", undefined],
      ["/login", "/fast#x", "cancelled"],
    ])
    expect(guards).toEqual(["/fast", "/login"])
  })

  test("onError gets a data error with the target route before the error page; the remover unregisters", () =>
    quiet(async () => {
      const { navigator, updates } = routerSetup({
        errorPage: "E",
        respond: () => jsonResponse({ routes: { fast: { error: createError({ status: 418, message: "teapot" }) } } }),
      })
      const seen: Array<[number, string | undefined, number]> = []
      const remove = navigator.onError((error, to) => void seen.push([error.status, to?.name, updates.length]))
      await navigator.navigate("/fast")
      expect(seen).toEqual([[418, "fast", 0]])
      expect(updates).toEqual(["/fast"])
      remove()
      await navigator.navigate("/")
      await navigator.navigate("/fast")
      expect(seen).toHaveLength(1)
    }))

  test("isReady resolves when start reports the first render ended, mounted or failed, not at app:mounted itself", async () => {
    const { navigator, app } = routerSetup()
    let ready = false
    void navigator.isReady().then(() => (ready = true))
    await app.hooks.callHook("app:mounted", app)
    await Bun.sleep(1)
    expect(ready).toBe(false)
    navigatorReady(navigator)
    await until(() => ready)
    expect(ready).toBe(true)
    const failed = makeNavigator({ root, routes: users, baseURL: "/", payload: {}, adapter: { update() {} } })
    navigatorReady(failed, false)
    await failed.isReady()
    failed.destroy()
  })

  test("getRoutes lists every page route's name and pattern, without meta", () => {
    const { navigator } = routerSetup()
    expect(navigator.getRoutes()).toEqual([
      { name: "index", path: "/" },
      { name: "users", path: "/users" },
      { name: "users-id", path: "/users/:id" },
      { name: "users-files", path: "/users/:id/files/**:path?" },
      { name: "plain", path: "/plain" },
      { name: "login", path: "/login" },
      { name: "fast", path: "/fast" },
    ])
  })

  test("hasRoute is true for a page route name, nested ones included", () => {
    const { navigator } = routerSetup()
    expect(navigator.hasRoute("users-id")).toBe(true)
    expect(navigator.hasRoute("users")).toBe(true)
    expect(navigator.hasRoute("nope")).toBe(false)
  })

  test("currentRoute is the route on screen", async () => {
    const { navigator } = routerSetup()
    expect(navigator.currentRoute.name).toBe("index")
    await navigator.navigate("/users/9?tab=x")
    expect(navigator.currentRoute).toMatchObject({
      name: "users-id",
      params: { id: "9" },
      query: { tab: "x" },
      fullPath: "/users/9?tab=x",
    })
  })
})

describe("layout load files", () => {
  function loadSetup(payload: Record<string, unknown> = {}, options: Partial<NavigatorOptions> = {}) {
    const runs = { layout: 0, a: 0 }
    const seen: unknown[] = []
    const sent: string[] = []
    const routes: LazyRoute[] = [
      {
        name: "a",
        path: "/a",
        hasLoader: true,
        component: async () => ({ default: "a" }),
        sharedLoader: async () => ({
          load: async ({ parent }: { parent(): Promise<unknown> }) => (seen.push(await parent()), { a: ++runs.a }),
        }),
        children: [],
      },
      {
        name: "b",
        path: "/b",
        hasLoader: true,
        component: async () => ({ default: "b" }),
        sharedLoader: async () => ({
          load: async ({ parent }: { parent(): Promise<unknown> }) => (seen.push(await parent()), {}),
        }),
        children: [],
      },
    ]
    history.replaceState(null, "", "/a")
    const nav = makeNavigator({
      root,
      routes,
      layouts: { default: async () => ({ default: "D" }) },
      layoutLoaders: ["default"],
      layoutSharedLoaders: { default: async () => ({ load: () => ({ user: "ada", run: ++runs.layout }) }) },
      baseURL: "/",
      route: {
        name: "a",
        path: "/a",
        fullPath: "/a",
        params: {},
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      payload: {
        route: "a",
        data: { "layout:default": { user: "ada", run: 0 }, a: { a: 0 } },
        state: {},
        config: {},
        serverRendered: true,
        ...payload,
      },
      adapter: { update: () => {} },
      fetch: async (input) => {
        sent.push(input)
        return jsonResponse({ routes: {} })
      },
      ...options,
    })
    navigator = nav
    return { nav, runs, seen, sent }
  }

  test("a navigation inside the layout keeps its load and hands parent() its value; refresh runs it, with no request", async () => {
    const { nav, runs, seen, sent } = loadSetup()
    await nav.navigate("/b")
    await settle()
    expect([runs.layout, seen]).toEqual([0, [{ user: "ada", run: 0 }]])
    await nav.refresh()
    await settle()
    expect(runs.layout).toBe(1)
    expect(seen.at(-1)).toEqual({ user: "ada", run: 1 })
    expect(sent).toEqual([])
  })

  test("after a prerendered document the first navigation runs the layout's load, unless the browser loaded its data", async () => {
    const options = { hydrated: true, data: { staleTime: Infinity } }
    const { nav, runs, seen } = loadSetup({ prerendered: true, loadedAt: Date.now() }, options)
    await nav.navigate("/b")
    expect([runs.layout, seen]).toEqual([1, [{ user: "ada", run: 1 }]])
    await nav.navigate("/a")
    expect([runs.layout, runs.a]).toEqual([1, 1])
    nav.destroy()
    const loaded = loadSetup({ prerendered: true, omitted: ["layout:default"] }, options)
    await loaded.nav.navigate("/b")
    expect(loaded.runs.layout).toBe(0)
  })
})

describe("URL reads", () => {
  type Load = (ctx: LoaderContext) => unknown
  function readsSetup(
    loads: { layout: Load; page: Load },
    start: { path?: string; payload?: Record<string, unknown>; data?: NavigatorOptions["data"] } = {},
  ) {
    const runs = { layout: 0, page: 0 }
    const sent: string[] = []
    const path = start.path ?? "/docs/en/a"
    const url = new URL(path, "http://localhost")
    const docs = url.pathname.startsWith("/docs/")
    const [, , lang = "", slug = ""] = url.pathname.split("/")
    const routes: LazyRoute[] = [
      {
        name: "doc",
        path: "/docs/:lang/:slug",
        hasLoader: true,
        component: async () => ({ default: "doc" }),
        sharedLoader: async () => ({ load: (ctx: LoaderContext) => (runs.page++, loads.page(ctx)) }),
        children: [],
      },
      {
        name: "list",
        path: "/list",
        hasLoader: true,
        component: async () => ({ default: "list" }),
        sharedLoader: async () => ({ load: (ctx: LoaderContext) => (runs.page++, loads.page(ctx)) }),
        children: [],
      },
    ]
    history.replaceState(null, "", path)
    const name = docs ? "doc" : "list"
    const nav = makeNavigator({
      root,
      routes,
      layouts: { default: async () => ({ default: "D" }) },
      layoutLoaders: ["default"],
      layoutSharedLoaders: {
        default: async () => ({ load: (ctx: LoaderContext) => (runs.layout++, loads.layout(ctx)) }),
      },
      baseURL: "/",
      route: {
        name,
        path: url.pathname,
        fullPath: path,
        params: docs ? { lang, slug } : {},
        query: Object.fromEntries(url.searchParams),
        search: Object.fromEntries(url.searchParams),
        hash: "",
        meta: {},
        matched: [],
      },
      payload: {
        route: name,
        data: { "layout:default": { tree: lang }, [name]: { page: slug } },
        state: {},
        config: {},
        serverRendered: true,
        ...start.payload,
      },
      ...(start.data ? { data: start.data } : {}),
      adapter: { update: () => {} },
      fetch: async (input) => {
        sent.push(input)
        return jsonResponse({ routes: {} })
      },
    })
    navigator = nav
    return { nav, runs, sent }
  }
  const byLang: Load = ({ params }) => ({ tree: params.lang })
  const bySlug: Load = ({ params }) => ({ page: params.slug })
  const documentReads = {
    urlReads: {
      "layout:default": { params: ["lang"], search: [] },
      doc: { params: ["slug"], search: [] },
    },
  }

  test("a layout whose load reads params.lang is kept across a slug change and runs on a lang change", async () => {
    const { nav, runs, sent } = readsSetup({ layout: byLang, page: bySlug }, { payload: documentReads })
    await nav.navigate("/docs/en/b")
    expect(runs).toEqual({ layout: 0, page: 1 })
    await nav.navigate("/docs/de/b")
    expect(runs).toEqual({ layout: 1, page: 2 })
    await nav.navigate("/docs/de/c")
    expect(runs).toEqual({ layout: 1, page: 3 })
    expect(sent).toEqual([])
  })

  test("without urlReads in the payload the first navigation runs the layout; the reads of that run keep it after", async () => {
    const { nav, runs } = readsSetup({ layout: byLang, page: bySlug })
    await nav.navigate("/docs/en/b")
    expect(runs).toEqual({ layout: 1, page: 1 })
    await nav.navigate("/docs/en/c")
    expect(runs).toEqual({ layout: 1, page: 2 })
  })

  test("a layout whose load spreads params runs on any param change", async () => {
    const spread: Load = ({ params }) => ({ ...params })
    const { nav, runs } = readsSetup({ layout: spread, page: bySlug })
    await nav.navigate("/docs/en/b")
    await nav.navigate("/docs/en/c")
    expect(runs).toEqual({ layout: 2, page: 2 })
  })

  test("a page whose load reads query.page is kept when another key changes its value, and runs when page changes or a key comes or goes", async () => {
    const byPage: Load = ({ query }) => ({ page: query.page })
    const { nav, runs } = readsSetup(
      { layout: () => ({ tree: "" }), page: byPage },
      {
        path: "/list?page=1&tab=a",
        payload: {
          urlReads: { "layout:default": { params: [], search: [] }, list: { params: [], search: ["page"] } },
        },
      },
    )
    await nav.navigate("/list?page=1&tab=b")
    expect(runs).toEqual({ layout: 0, page: 0 })
    await nav.navigate("/list?tab=b&page=2")
    expect(runs).toEqual({ layout: 0, page: 1 })
    await nav.navigate("/list?page=2")
    expect(runs).toEqual({ layout: 1, page: 2 })
  })

  test("a page below a layout that ran is not kept, though the parts it read are the same", async () => {
    const { nav, runs } = readsSetup(
      { layout: byLang, page: () => ({ page: "fixed" }) },
      {
        payload: { urlReads: { "layout:default": { params: ["lang"], search: [] }, doc: { params: [], search: [] } } },
      },
    )
    await nav.navigate("/docs/en/b")
    expect(runs).toEqual({ layout: 0, page: 0 })
    await nav.navigate("/docs/de/b")
    expect(runs).toEqual({ layout: 1, page: 1 })
  })

  test("a cached entry is found by the values of its reads, not by every param of the page", async () => {
    const { nav, runs } = readsSetup(
      { layout: byLang, page: bySlug },
      { payload: { ...documentReads, loadedAt: Date.now() }, data: { staleTime: 60_000 } },
    )
    await nav.navigate("/docs/de/a")
    expect(runs).toEqual({ layout: 1, page: 1 })
    await nav.navigate("/docs/en/b")
    expect(runs).toEqual({ layout: 1, page: 2 })
  })
})

test("a refresh whose middleware calls setPageLayout runs the new layout's load, not the old one's, and renders the new layout", async () => {
  const runs = { default: 0, guest: 0 }
  const trees: string[][] = []
  history.replaceState(null, "", "/a")
  navigator = makeNavigator({
    root,
    routes: [
      {
        name: "a",
        path: "/a",
        hasLoader: true,
        component: async () => ({ default: "a" }),
        sharedLoader: async () => ({ load: () => ({}) }),
        children: [],
      },
    ],
    layouts: { default: async () => ({ default: "D" }), guest: async () => ({ default: "G" }) },
    layoutLoaders: ["default", "guest"],
    layoutSharedLoaders: {
      default: async () => ({ load: () => ({ run: ++runs.default }) }),
      guest: async () => ({ load: () => ({ run: ++runs.guest }) }),
    },
    middleware: [
      {
        name: "pick",
        load: async () => ({
          default: ((_to, _from, ctx) =>
            setPageLayout("guest", ctx, { props: { collapsed: true } })) satisfies Middleware,
        }),
      },
    ],
    baseURL: "/",
    route: {
      name: "a",
      path: "/a",
      fullPath: "/a",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    payload: { route: "a", data: { "layout:default": { run: 0 }, a: {} }, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void trees.push(ctx.tree.components.map((entry) => `${entry.id}=${entry.component}`)) },
  })
  await navigator.refresh()
  await settle()
  expect(runs).toEqual({ default: 0, guest: 1 })
  expect(trees.at(-1)).toEqual(["layout:guest=G", "a=a"])
})

test("a superseded navigation's middleware that calls setPageLayout after the next navigation's middleware began leaves that navigation's layout alone", async () => {
  const trees: string[][] = []
  const gates = new Map<string, () => void>()
  const arrivals = new Map<string, () => void>()
  const arrived = (path: string) => new Promise<void>((resolve) => arrivals.set(path, resolve))
  let called!: () => void
  const lateCall = new Promise<void>((resolve) => (called = resolve))
  const hold: Middleware = async (to, _from, ctx) => {
    await new Promise<void>((resolve) => {
      gates.set(to.path, resolve)
      arrivals.get(to.path)?.()
    })
    if (to.path === "/a") {
      setPageLayout("guest", ctx, { props: { from: "a" } })
      called()
    }
  }
  history.replaceState(null, "", "/c")
  navigator = makeNavigator({
    root,
    routes: [page("a", "/a"), page("b", "/b"), page("c", "/c")],
    layouts: { default: async () => ({ default: "D" }), guest: async () => ({ default: "G" }) },
    middleware: [{ name: "hold", load: async () => ({ default: hold }) }],
    baseURL: "/",
    route: {
      name: "c",
      path: "/c",
      fullPath: "/c",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    payload: { route: "c", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void trees.push(ctx.tree.components.map((entry) => `${entry.id}=${entry.component}`)) },
  })
  const atA = arrived("/a")
  const toA = navigator.navigate("/a")
  await atA
  const atB = arrived("/b")
  const toB = navigator.navigate("/b")
  await atB
  gates.get("/a")!()
  await lateCall
  gates.get("/b")!()
  await Promise.all([toA, toB])
  expect(location.href).toBe("http://localhost/b")
  expect(trees.at(-1)).toEqual(["layout:default=D", "b=b"])
  expect(trees.flat()).not.toContain("layout:guest=G")
})

test("the status of the document stays out of the next page's payload, and a payload file marks it prerendered", async () => {
  const seen: Array<{ route: string; status: unknown; prerendered: unknown }> = []
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true, status: 206, prerendered: true },
    adapter: {
      update: (ctx) =>
        void seen.push({ route: ctx.route.name, status: ctx.payload.status, prerendered: ctx.payload.prerendered }),
    },
    fetch: async (input) =>
      input.includes("_payload.json") ? payloadAnswer("slow", { data: { slow: 1 } }) : routesAnswer({ fast: 2 }),
  })
  await navigator.navigate("/plain")
  expect(seen).toEqual([{ route: "plain", status: undefined, prerendered: undefined }])
  setPrerenderedData(true)
  setBuildId("b1")
  try {
    await navigator.navigate("/slow")
    expect(seen.at(-1)).toEqual({ route: "slow", status: undefined, prerendered: true })
  } finally {
    staticCleanup()
  }
})

/** Page `a` with a loader on screen; `control.offline` makes the next data requests reject as `fetch` does with no network. */
function focusSetup(options: { data?: NavigatorOptions["data"]; offlineRetry?: boolean } = {}) {
  const sent: string[] = []
  const updates: string[] = []
  const control = { offline: 0, hold: undefined as Promise<void> | undefined }
  history.replaceState(null, "", "/a")
  navigator = makeNavigator({
    root,
    routes: [page("a", "/a", true), page("b", "/b", true)],
    baseURL: "/",
    ...(options.data ? { data: options.data } : {}),
    ...(options.offlineRetry ? { offlineRetry: true, features: { offlineRetry: offlineRetryFeature } } : {}),
    route: {
      name: "a",
      path: "/a",
      fullPath: "/a",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    payload: { route: "a", data: { a: { v: 0 } }, deps: { a: ["k"] }, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.url.pathname) },
    fetch: async (input) => {
      sent.push(input)
      if (control.hold) await control.hold
      if (control.offline > 0) {
        control.offline--
        throw new TypeError("Failed to fetch")
      }
      return jsonResponse({
        routes: { [new URL(input, "http://localhost").pathname.split("/")[3]!]: { v: sent.length } },
      })
    },
  })
  const visible = (state: "visible" | "hidden") => {
    ;(document as unknown as { visibilityState: string }).visibilityState = state
    for (const fn of documentListeners.get("visibilitychange") ?? []) fn({} as never)
  }
  const online = () => {
    for (const fn of windowListeners.get("online") ?? []) fn({} as never)
  }
  return { navigator, sent, updates, control, visible, online }
}

const goLogin = serverFunctionStub<string, string>("feedfacefeedface", {
  method: "POST",
  url: "/_hamur/fn/feedfacefeedface",
})
const fnRedirect = (to: string, flags: { document?: true; replace?: true } = {}) =>
  new Response(stringify({ redirect: to, ...flags }), {
    headers: { "content-type": "application/json", "x-hamur-fn": "redirect" },
  })

/** `/dash` has a server loader, `/dash/a` a shared one; `/s` and `/s/a` are shared. */
function sharedSetup(
  options: {
    load?: Record<
      string,
      (ctx: Record<string, unknown> & { parent(): Promise<unknown>; signal: AbortSignal }) => unknown
    >
    shouldRefresh?: () => boolean
    payload?: NavigatorOptions["payload"]
    route?: NavigatorOptions["route"]
    data?: NavigatorOptions["data"]
    answer?: (url: URL) => Response | undefined
    middleware?: MiddlewareRecord[]
  } = {},
) {
  const runs: Record<string, number> = {}
  const log: string[] = []
  const sent: string[] = []
  const updates: Array<{ route: string; path: string; data: Record<string, unknown>; error?: unknown }> = []
  const shared = (name: string) => async () => ({
    load: async (ctx: unknown) => {
      runs[name] = (runs[name] ?? 0) + 1
      const own = options.load?.[name]
      return own ? own(ctx as never) : { from: name }
    },
  })
  const module = (name: string) => async () => ({
    default: name,
    ...(options.shouldRefresh ? { shouldRefresh: options.shouldRefresh } : {}),
  })
  const routes: LazyRoute[] = [
    {
      name: "dash",
      path: "/dash",
      hasLoader: true,
      component: module("dash"),
      children: [
        {
          name: "dash-a",
          path: "/dash/a",
          hasLoader: true,
          sharedLoader: shared("dash-a"),
          component: module("dash-a"),
          children: [],
        },
      ],
    },
    {
      name: "s",
      path: "/s",
      hasLoader: true,
      sharedLoader: shared("s"),
      component: module("s"),
      children: [
        {
          name: "s-a",
          path: "/s/a",
          hasLoader: true,
          sharedLoader: shared("s-a"),
          component: module("s-a"),
          children: [],
        },
      ],
    },
    {
      name: "loop",
      path: "/loop",
      hasLoader: true,
      sharedLoader: shared("loop"),
      component: module("loop"),
      children: [],
    },
    { name: "u", path: "/u/:id", hasLoader: true, sharedLoader: shared("u"), component: module("u"), children: [] },
    page("login", "/login"),
    page("index", "/"),
  ]
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    errorPage: "E",
    payload: options.payload ?? { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    ...(options.route ? { route: options.route } : {}),
    ...(options.data ? { data: options.data } : {}),
    ...(options.middleware ? { middleware: options.middleware } : {}),
    adapter: {
      update: (ctx) =>
        void updates.push({
          route: ctx.route.name,
          path: `${ctx.url.pathname}${ctx.url.search}`,
          data: ctx.payload.data as Record<string, unknown>,
          ...(ctx.payload.error ? { error: ctx.payload.error } : {}),
        }),
    },
    fetch: async (input) => {
      sent.push(input)
      const url = new URL(input, "http://localhost")
      const own = options.answer?.(url)
      if (own) return own
      if (url.pathname === "/sc/_payload.json")
        return jsonResponse({ route: "sc", data: { sc: { file: "sc" } }, state: {}, buildId: "b1" })
      if (url.pathname.endsWith("/_payload.json"))
        return jsonResponse({
          route: "s-a",
          data: { s: { file: "s" }, "s-a": { file: "s-a" } },
          state: {},
          buildId: "b1",
        })
      const routes: Record<string, unknown> = {}
      if (url.pathname.startsWith("/dash")) routes.dash = { server: "dash" }
      if (url.pathname === "/cs") routes.cs = { server: "cs" }
      return routesAnswer(routes)
    },
  })
  return { runs, log, sent, updates, navigator }
}

test("a chain of shared routes loads with no data request: each load runs once and commits", async () => {
  const { runs, sent, updates, navigator } = sharedSetup({
    load: { "s-a": async ({ parent }) => ({ parent: await parent() }) },
  })
  await navigator.navigate("/s/a")
  expect(sent).toEqual([])
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.at(-1)).toEqual({
    route: "s-a",
    path: "/s/a",
    data: { s: { from: "s" }, "s-a": { parent: { from: "s" } } },
  })
})

test("refresh(key) re-runs the load with that dependency and only that one, with no request", async () => {
  const { runs, sent, updates, navigator } = sharedSetup({
    load: {
      s: ({ depends }) => ((depends as (key: string) => void)("all"), { from: "s" }),
      "s-a": ({ depends }) => ((depends as (key: string) => void)("k:a"), { n: 1 }),
    },
  })
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.refresh("k:a")
  expect(runs).toEqual({ s: 1, "s-a": 2 })
  await navigator.refresh(["all"])
  expect(runs).toEqual({ s: 2, "s-a": 2 })
  expect(sent).toEqual([])
  expect(updates.at(-1)!.path).toBe("/s/a")
})

test("a kept shared parent gives parent() the data on screen and does not run again", async () => {
  const { runs, sent, updates, navigator } = sharedSetup({
    load: { "s-a": async ({ parent }) => ({ parent: await parent() }) },
  })
  await navigator.navigate("/s")
  await navigator.navigate("/s/a")
  expect(sent).toEqual([])
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.at(-1)!.data).toEqual({ s: { from: "s" }, "s-a": { parent: { from: "s" } } })
})

test("a stub's redirect inside a shared load lands on /login with one history entry, even when the load swallows it", async () => {
  const calls = stubFetch(() => fnRedirect("/login"))
  const { sent, updates, navigator } = sharedSetup({
    load: {
      "s-a": async () => {
        try {
          await goLogin("x")
        } catch {}
        return { swallowed: true }
      },
    },
  })
  const before = history.length
  await navigator.navigate("/s/a")
  await settle()
  expect(calls).toHaveLength(1)
  expect(sent).toEqual([])
  expect(location.href).toBe("http://localhost/login")
  expect(history.length).toBe(before + 1)
  expect(updates.map((update) => update.route)).toEqual(["login"])
})

test("a function that always redirects is stopped by the loop guard after two calls", async () => {
  let call = 0
  const calls = stubFetch(() => fnRedirect(++call % 2 ? "/loop?n=2" : "/loop"))
  const { updates, navigator } = sharedSetup({ load: { loop: async () => goLogin("x") } })
  await navigator.navigate("/loop").catch(() => {})
  await settle()
  expect(calls).toHaveLength(2)
  expect(updates.map((update) => update.route)).toEqual(["error"])
  expect(updates[0]!.error).toEqual(expect.objectContaining({ status: 500 }))
})

test("refresh() on a shared page whose shouldRefresh answers false makes no call", async () => {
  const { runs, sent, navigator } = sharedSetup({ shouldRefresh: () => false })
  await navigator.navigate("/s/a")
  await navigator.refresh()
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(sent).toEqual([])
})

test("a superseded shared run never commits and its signal is aborted", async () => {
  let release: () => void = () => {}
  let signal: AbortSignal | undefined
  const { updates, navigator } = sharedSetup({
    load: {
      "s-a": async (ctx) => {
        signal = ctx.signal
        await new Promise<void>((resolve) => (release = resolve))
        return { late: true }
      },
    },
  })
  const first = navigator.navigate("/s/a").catch(() => {})
  await settle()
  await navigator.navigate("/login")
  release()
  await first
  await settle()
  expect(signal!.aborted).toBe(true)
  expect(updates.map((update) => update.route)).toEqual(["login"])
})

test("a throw from a shared load is a route error: the error page with its status, the URL stays", async () => {
  const { updates, navigator } = sharedSetup({
    load: {
      "s-a": () => {
        throw createError({ status: 403, message: "Nope" })
      },
    },
  })
  await navigator.navigate("/s/a").catch(() => {})
  expect(updates.at(-1)).toEqual(
    expect.objectContaining({ route: "error", error: { url: "/s/a", route: "s-a", status: 403, message: "Nope" } }),
  )
  expect(location.href).toBe("http://localhost/s/a")
})

test("on static output a shared route reads its _payload.json and never runs load", async () => {
  setPrerenderedData(true)
  setBuildId("b1")
  try {
    const { runs, sent, updates, navigator } = sharedSetup()
    await navigator.navigate("/s/a")
    expect(runs).toEqual({})
    expect(sent).toEqual(["/s/a/_payload.json?_b=b1"])
    expect(updates.at(-1)!.data).toEqual({ s: { file: "s" }, "s-a": { file: "s-a" } })
  } finally {
    setPrerenderedData(false)
    setBuildId(undefined)
  }
})

test("a prefetch runs load once; the navigation uses that result once, a later one runs load again", async () => {
  const { runs, sent, navigator } = sharedSetup()
  await navigator.prefetch("/s/a")
  await settle()
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.navigate("/login")
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 2, "s-a": 2 })
  expect(sent).toEqual([])
})

const userContext = createRouteContext<{ name: string } | null>("nav-user", null)

/** A global middleware that sets the user for each navigation and refresh, and loads of `s` and `s-a` that read it; `answer` decides what the middleware returns on its run `n`. */
function contextSetup(options: { answer?: (n: number) => unknown; serverRendered?: boolean } = {}) {
  let count = 0
  const auth: Middleware = (_to, _from, ctx) => {
    ctx.context.set(userContext, { name: `ada ${++count}` })
    return options.answer?.(count)
  }
  const middleware: MiddlewareRecord[] = [{ name: "auth", load: async () => ({ default: auth }) }]
  const read = (ctx: Record<string, unknown>) => ({
    user: (ctx.context as LoaderContext["context"]).get(userContext)?.name,
  })
  if (!options.serverRendered)
    return { ...sharedSetup({ middleware, load: { s: read, "s-a": read } }), middlewareRuns: () => count }
  history.replaceState(null, "", "/s/a")
  const setup = sharedSetup({
    middleware,
    load: { s: read, "s-a": read },
    route: {
      name: "s-a",
      path: "/s/a",
      fullPath: "/s/a",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    payload: {
      route: "s-a",
      data: { s: { user: "server" }, "s-a": { user: "server" } },
      state: {},
      config: {},
      serverRendered: true,
    },
  })
  return { ...setup, middlewareRuns: () => count }
}

test("a client navigation runs the middleware, whose value its loads read; a refresh runs it again", async () => {
  const { runs, updates, navigator } = contextSetup()
  await navigator.navigate("/s/a")
  expect(updates.at(-1)!.data).toEqual({ s: { user: "ada 1" }, "s-a": { user: "ada 1" } })
  await navigator.refresh()
  expect(runs).toEqual({ s: 2, "s-a": 2 })
  expect(updates.at(-1)!.data).toEqual({ s: { user: "ada 2" }, "s-a": { user: "ada 2" } })
})

test("a refresh of a server-rendered page runs its middleware, and the loads read the value it set", async () => {
  const { runs, updates, navigator, middlewareRuns } = contextSetup({ serverRendered: true })
  await navigator.refresh()
  expect(middlewareRuns()).toBe(1)
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.at(-1)).toMatchObject({ route: "s-a", data: { s: { user: "ada 1" }, "s-a": { user: "ada 1" } } })
})

test("the refresh after a POST action on a server-rendered page runs the middleware before the loads", async () => {
  const { updates, navigator } = contextSetup({ serverRendered: true })
  const fn = Object.assign(async () => "ok", { method: "POST" }) as unknown as Handler<void, string>
  const runner = createActionRunner(fn, { options: () => ({}), refresh: () => navigator!.refresh() })
  await runner.run()
  expect(updates.at(-1)!.data).toEqual({ s: { user: "ada 1" }, "s-a": { user: "ada 1" } })
})

test("a refresh whose middleware returns false keeps the page; one that redirects replaces the entry once", async () => {
  const kept = contextSetup({ serverRendered: true, answer: () => false })
  await kept.navigator.refresh()
  expect(kept.runs).toEqual({})
  expect(kept.updates).toEqual([])
  expect(location.href).toBe("http://localhost/s/a")
  navigator?.destroy()
  const moved = contextSetup({ serverRendered: true, answer: (n) => (n === 1 ? redirect("/login") : undefined) })
  const length = history.length
  await moved.navigator.refresh()
  await settle()
  expect(moved.middlewareRuns()).toBe(2)
  expect(moved.runs).toEqual({})
  expect(location.href).toBe("http://localhost/login")
  expect(history.length).toBe(length)
  expect(moved.updates.map((update) => update.route)).toEqual(["login"])
})

test("a refresh whose middleware redirects to the same page ends at the redirect-loop error, not in a loop", async () => {
  const { updates, navigator, middlewareRuns } = contextSetup({ serverRendered: true, answer: () => redirect("/s/a") })
  await navigator.refresh()
  await settle()
  expect(middlewareRuns()).toBeLessThan(5)
  expect(updates.at(-1)!.error).toMatchObject({
    status: 500,
    message: 'Redirect loop: "/s/a" was reached twice in one navigation',
  })
})

test("a refresh of a page with no route middleware runs only its loads", async () => {
  const { runs, updates, navigator } = sharedSetup({ load: { s: () => ({ n: 1 }) } })
  await navigator.navigate("/s")
  await navigator.refresh()
  expect(runs).toEqual({ s: 2 })
  expect(updates).toHaveLength(2)
})

test("a prefetched load that read the route context is not reused: the navigation runs it after its middleware", async () => {
  const { runs, updates, navigator } = contextSetup()
  const prefetched = await navigator.prefetch("/s/a")
  expect(prefetched).toMatchObject({
    type: "error",
    error: { message: 'Route context "nav-user" is not available while prefetching' },
  })
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 2, "s-a": 2 })
  expect(updates.at(-1)!.data).toEqual({ s: { user: "ada 1" }, "s-a": { user: "ada 1" } })
})

test("prefetch(to, { data: false }) loads chunks only: no load runs and a navigation runs it", async () => {
  const { runs, navigator } = sharedSetup()
  expect(await navigator.prefetch("/s/a", { data: false })).toEqual({ type: "chunks" })
  await settle()
  expect(runs).toEqual({})
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 1, "s-a": 1 })
})

test("prefetch returns loaded with the route data, and the following navigate runs no second load", async () => {
  const { runs, updates, navigator } = sharedSetup()
  expect(await navigator.prefetch("/s/a")).toEqual({
    type: "loaded",
    data: { s: { from: "s" }, "s-a": { from: "s-a" } },
  })
  expect(await navigator.prefetch("/s/a")).toEqual(expect.objectContaining({ type: "loaded" }))
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  await navigator.navigate("/s/a")
  expect(runs).toEqual({ s: 1, "s-a": 1 })
  expect(updates.at(-1)!.data).toEqual({ s: { from: "s" }, "s-a": { from: "s-a" } })
})

test("a held result is used once and expires after 30 seconds", async () => {
  const clock = spyOn(performance, "now")
  try {
    clock.mockReturnValue(1000)
    const { runs, navigator } = sharedSetup()
    await navigator.prefetch("/s/a")
    await navigator.navigate("/login")
    clock.mockReturnValue(1000 + 30_000)
    await navigator.navigate("/s/a")
    expect(runs).toEqual({ s: 2, "s-a": 2 })
    clock.mockReturnValue(1000 + 30_001)
    await navigator.prefetch("/s/a")
    await navigator.navigate("/login")
    clock.mockReturnValue(1000 + 30_000 + 29_999)
    await navigator.navigate("/s/a")
    expect(runs).toEqual({ s: 3, "s-a": 3 })
    await navigator.navigate("/login")
    await navigator.navigate("/s/a")
    expect(runs).toEqual({ s: 4, "s-a": 4 })
  } finally {
    clock.mockRestore()
  }
})

test("prefetch returns redirect and error results of a load, never rejects, and holds neither", async () => {
  const { runs, navigator } = sharedSetup({
    load: {
      "s-a": () => {
        throw redirect("/login")
      },
      loop: () => {
        throw createError({ status: 403, message: "Nope" })
      },
    },
  })
  expect(await navigator.prefetch("/s/a")).toEqual({ type: "redirect", location: "/login" })
  const error = await navigator.prefetch("/loop")
  expect(error).toEqual({ type: "error", error: expect.objectContaining({ status: 403, message: "Nope" }) })
  const before = runs["loop"]
  await navigator.prefetch("/loop")
  expect(runs["loop"]).toBe(before! + 1)
  const redirected = runs["s-a"]
  expect(await navigator.prefetch("/s/a")).toEqual({ type: "redirect", location: "/login" })
  expect(runs["s-a"]).toBe(redirected! + 1)
})

test("loaded.data holds the loads that ran: a layout or parent the screen keeps is not in it", async () => {
  const { runs, navigator } = sharedSetup()
  await navigator.navigate("/s")
  expect(await navigator.prefetch("/s/a")).toEqual({ type: "loaded", data: { "s-a": { from: "s-a" } } })
  expect(runs).toEqual({ s: 1, "s-a": 1 })
})

test("a prefetch cancelled by a superseded navigation to the same page resolves skipped", async () => {
  let release: () => void = () => {}
  const { navigator } = sharedSetup({
    load: {
      "s-a": () => new Promise((resolve) => (release = () => resolve({ late: true }))),
    },
  })
  const prefetched = navigator.prefetch("/s/a")
  await settle()
  const first = navigator.navigate("/s/a").catch(() => {})
  await settle()
  await navigator.navigate("/login")
  release()
  expect(await prefetched).toEqual({ type: "skipped" })
  await first
})

test("a prefetch of a URL a navigation is loading joins that load and runs none", async () => {
  let release: () => void = () => {}
  const { runs, navigator } = sharedSetup({
    load: {
      "s-a": () => new Promise((resolve) => (release = () => resolve({ ok: true }))),
    },
  })
  const going = navigator.navigate("/s/a")
  await settle()
  const prefetched = navigator.prefetch("/s/a")
  await settle()
  release()
  await going
  expect(await prefetched).toEqual({ type: "loaded", data: { s: { from: "s" }, "s-a": { ok: true } } })
  expect(runs).toEqual({ s: 1, "s-a": 1 })
})

test("a route location that names no page or lacks a param resolves skipped", async () => {
  const { runs, navigator } = sharedSetup()
  expect(await navigator.prefetch({ name: "nope" } as never)).toEqual({ type: "skipped" })
  expect(await navigator.prefetch({ name: "u", params: {} } as never)).toEqual({ type: "skipped" })
  expect(runs).toEqual({})
})

test("prefetch returns chunks for a page without a load and skipped for a target that is no page", async () => {
  const { sent, navigator } = sharedSetup()
  expect(await navigator.prefetch("/login")).toEqual({ type: "chunks" })
  expect(await navigator.prefetch("https://other.example/s/a")).toEqual({ type: "skipped" })
  expect(await navigator.prefetch("/nowhere/at/all")).toEqual({ type: "skipped" })
  expect(sent).toEqual([])
})

test("the router's prefetch passes its options and resolves skipped on the server", async () => {
  const { runs, navigator } = sharedSetup()
  const router = createRouterApi({
    navigator,
    baseURL: "/",
    href: (to: unknown) => String(to),
    route: navigator.get() as never,
  } as never)
  expect(await router.prefetch("/s/a", { data: false })).toEqual({ type: "chunks" })
  expect(runs).toEqual({})
  expect(
    await createRouterApi({ baseURL: "/", href: (to: unknown) => String(to), route: {} as never } as never).prefetch(
      "/s/a",
    ),
  ).toEqual({ type: "skipped" })
})

describe("dev: data prefetch off unless devServer.prefetch", () => {
  test("visible links prefetch nothing; hover and focus load chunks only and no load runs", async () => {
    const { observed, requests, hover, focus, idle, cleanup, stats } = prefetchSetup(undefined, { dataPrefetch: false })
    try {
      expect(observed).toHaveLength(0)
      expect(idle).toHaveLength(0)
      expect(stats().chunkLoads).toBe(0)
      hover()
      await settle()
      focus()
      await settle()
      expect(stats().chunkLoads).toBeGreaterThan(0)
      expect(requests).toEqual([])
    } finally {
      cleanup()
    }
  })

  test("with data prefetch on, hover runs the load and visible links stay chunks only", async () => {
    const { requests, hover, showAll, runIdle, cleanup, stats } = prefetchSetup(undefined, { dataPrefetch: true })
    try {
      hover()
      await settle()
      expect(requests).toHaveLength(1)
      const chunksBefore = stats().chunkLoads
      showAll()
      await runIdle()
      expect(stats().chunkLoads - chunksBefore).toBe(100)
      expect(requests).toHaveLength(1)
    } finally {
      cleanup()
    }
  })
})

function withNavigateTarget<T>(run: () => Promise<T>): Promise<T> {
  setNavigateTarget({ navigator: navigator!, href: (to) => String(to), origin: "http://localhost" })
  return run().finally(() => setNavigateTarget(undefined))
}

describe("a redirect from a server function handler carries document and replace", () => {
  const call = async (flags: { document?: true; replace?: true }) => {
    stubFetch(() => fnRedirect("/login", flags))
    const { navigator } = sharedSetup()
    await withNavigateTarget(async () => {
      const error = await goLogin("x").catch((reason) => reason)
      expect([error.to, error.document, error.replace]).toEqual(["/login", flags.document, flags.replace])
      await settle()
    })
    return navigator
  }

  test("document loads the target with location.assign", async () => {
    await call({ document: true })
    expect(assigned).toEqual(["http://localhost/login"])
  })

  test("document with replace loads the target with location.replace", async () => {
    await call({ document: true, replace: true })
    expect(assigned).toEqual(["replace http://localhost/login"])
  })

  test("replace alone replaces the history entry and loads no document", async () => {
    const replaced = spyOn(history, "replaceState")
    await call({ replace: true })
    expect(assigned).toEqual([])
    expect(replaced).toHaveBeenCalled()
    expect(location.href).toBe("http://localhost/login")
  })

  test("a plain redirect pushes the entry", async () => {
    const pushed = spyOn(history, "pushState")
    await call({})
    expect(assigned).toEqual([])
    expect(pushed).toHaveBeenCalled()
  })
})

test("the redirect of a superseded run's call is dropped and never reaches the shared run that replaced it", async () => {
  let answer: () => void = () => {}
  let releaseLoop: () => void = () => {}
  const answered = new Promise<void>((resolve) => (answer = resolve))
  const calls = stubFetch(() => answered.then(() => fnRedirect("/login")))
  const { updates, navigator } = sharedSetup({
    load: {
      "s-a": () => goLogin("x"),
      loop: () => new Promise((resolve) => (releaseLoop = () => resolve({ loop: true }))),
    },
  })
  await withNavigateTarget(async () => {
    const first = navigator.navigate("/s/a").catch(() => {})
    await settle()
    const second = navigator.navigate("/loop").catch(() => {})
    await settle()
    answer()
    await first
    await settle()
    releaseLoop()
    await second
    await settle()
  })
  expect(calls).toHaveLength(1)
  expect(location.href).toBe("http://localhost/loop")
  expect(updates.map((update) => update.route)).toEqual(["loop"])
})

test("a call the page makes while a shared load runs navigates to its own redirect", async () => {
  let release: () => void = () => {}
  const calls = stubFetch(() => fnRedirect("/login"))
  const { updates, navigator } = sharedSetup({
    load: { "s-a": () => new Promise((resolve) => (release = () => resolve({ late: true }))) },
  })
  await withNavigateTarget(async () => {
    const pending = navigator.navigate("/s/a").catch(() => {})
    await settle()
    await goLogin("click").catch(() => {})
    await settle()
    expect(location.href).toBe("http://localhost/login")
    release()
    await pending
    await settle()
  })
  expect(calls).toHaveLength(1)
  expect(location.href).toBe("http://localhost/login")
  expect(updates.map((update) => update.route)).toEqual(["login"])
})

test("a redirect from a data call of the committed page replaces that page, a click's call pushes", async () => {
  const calls = stubFetch(() => fnRedirect("/login"))
  const { navigator } = sharedSetup()
  const store = createAsyncData()
  await withNavigateTarget(async () => {
    await navigator.navigate("/s")
    const before = history.length
    await store.fetch("guard", ({ signal }) => goLogin("x", { signal }))
    await settle()
    expect(calls).toHaveLength(1)
    expect(location.href).toBe("http://localhost/login")
    expect(history.length).toBe(before)
    expect(store.redirected()).toEqual({ to: "/login", status: 302 })

    await navigator.navigate("/s")
    const clicked = history.length
    await goLogin("click").catch(() => {})
    await settle()
    expect(location.href).toBe("http://localhost/login")
    expect(history.length).toBe(clicked + 1)
  })
})

test("a call made after an await with the load's signal is held for the run", async () => {
  const calls = stubFetch(() => fnRedirect("/login"))
  const { updates, navigator } = sharedSetup({
    load: {
      "s-a": async ({ signal }) => {
        await Promise.resolve()
        await goLogin("x", { signal }).catch(() => {})
        return { swallowed: true }
      },
    },
  })
  await navigator.navigate("/s/a")
  await settle()
  expect(calls).toHaveLength(1)
  expect(location.href).toBe("http://localhost/login")
  expect(updates.map((update) => update.route)).toEqual(["login"])
})

test("a shared load's redirect to another origin without external is a 500 and is not followed", async () => {
  const { updates, navigator } = sharedSetup({
    load: {
      "s-a": () => {
        throw redirect("https://evil.example/x")
      },
    },
  })
  await navigator.navigate("/s/a").catch(() => {})
  expect(assigned).toEqual([])
  expect(updates.at(-1)).toEqual(
    expect.objectContaining({ route: "error", error: expect.objectContaining({ status: 500 }) }),
  )
})

test("a prefetched shared run is dropped once the parent on screen changed since the prefetch", async () => {
  let version = 0
  const { runs, updates, navigator } = sharedSetup({
    load: { s: () => ({ v: ++version }), "s-a": async ({ parent }) => ({ parent: await parent() }) },
  })
  await navigator.navigate("/s")
  await navigator.prefetch("/s/a")
  await settle()
  await navigator.navigate("/login")
  await navigator.navigate("/s")
  await navigator.navigate("/s/a")
  expect(runs["s-a"]).toBe(2)
  expect(updates.at(-1)!.data).toEqual({ s: { v: 2 }, "s-a": { parent: { v: 2 } } })
})

describe("refresh() re-reads the page", () => {
  const dataGets = (sent: { method: string }[]) => sent.filter((r) => r.method === "GET").length
  const fn = Object.assign(async () => {}, { id: "0123456789abcdef" })

  function noLoaderSetup() {
    const sent: string[] = []
    const updates: string[] = []
    history.replaceState(null, "", "/plain")
    const app = testApp()
    navigator = makeNavigator({
      root,
      routes: [page("plain", "/plain", false), page("other", "/other", true)],
      baseURL: "/",
      app,
      route: {
        name: "plain",
        path: "/plain",
        fullPath: "/plain",
        params: {},
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      payload: { route: "plain", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (context) => void updates.push(context.route.path) },
      fetch: async (input) => {
        sent.push(input)
        return jsonResponse({ routes: { other: {} } })
      },
    })
    return { sent, app, updates }
  }

  test("refresh() of a page with no load renders it again between page:start and page:finish, with no data request", async () => {
    const { sent, app, updates } = noLoaderSetup()
    const hooks: string[] = []
    app.hooks.hook("page:start", (_route, info) => void hooks.push(`start ${info?.action}`))
    app.hooks.hook("page:finish", (_route, info) => void hooks.push(`finish ${info?.action}`))
    await navigator!.refresh()
    expect([sent.length, updates, hooks]).toEqual([0, ["/plain"], ["start refresh", "finish refresh"]])
    await navigator!.refresh("k")
    expect(updates).toEqual(["/plain"])
  })

  test("no target: the load files commit, then every live entry refreshes", async () => {
    const { sent, app, onTodos, navigator: nav } = actionSetup(dataOr(() => answer({ type: "success", status: 200 })))
    const order: string[] = []
    app.asyncData!.onRefresh("a", async () => void order.push(`a after ${dataGets(sent)}`))
    app.asyncData!.onRefresh("b", async () => void order.push(`b after ${dataGets(sent)}`))
    await onTodos()
    const before = dataGets(sent)
    await nav.refresh()
    expect(dataGets(sent)).toBe(before + 1)
    expect(order).toEqual([`a after ${before + 1}`, `b after ${before + 1}`])
  })

  test("a page with no load sends no data request and refreshes every live entry", async () => {
    const { sent, app } = noLoaderSetup()
    let refreshed = 0
    app.asyncData!.onRefresh("k", async () => void refreshed++)
    await navigator!.refresh()
    expect([sent.length, refreshed]).toEqual([0, 1])
  })

  test("a string, a list, a handler with input and a handler alone name their entries and send no data request", async () => {
    const { sent, app } = noLoaderSetup()
    const hits: string[] = []
    const one = asyncDataKey(fn, { id: 1 })
    const two = asyncDataKey(fn, { id: 2 })
    const other = asyncDataKey(
      Object.assign(async () => {}, { id: "fedcba9876543210" }),
      { id: 1 },
    )
    for (const key of ["a", "b", one, two, other]) {
      app.asyncData!.fetch(key, () => 1)
      app.asyncData!.subscribe(key, () => {})
      app.asyncData!.onRefresh(key, async () => void hits.push(key))
    }
    await navigator!.refresh("a")
    expect(hits.splice(0)).toEqual(["a"])
    await navigator!.refresh(["a", "b"])
    expect(hits.splice(0)).toEqual(["a", "b"])
    await navigator!.refresh(fn, { id: 2 })
    expect(hits.splice(0)).toEqual([two])
    await navigator!.refresh(fn)
    expect(hits.splice(0).sort()).toEqual([one, two].sort())
    expect(sent).toEqual([])
  })

  test("an entry with no hook re-runs its own handler", async () => {
    const { app } = noLoaderSetup()
    let runs = 0
    app.asyncData!.fetch("k", () => ++runs)
    await app.asyncData!.settled()
    await navigator!.refresh("k")
    expect(runs).toBe(2)
  })

  test("refresh(keys) stays targeted: it re-runs and refreshes only what has those keys", async () => {
    const { sent } = focusSetup()
    await navigator!.refresh(["nothing"])
    expect(sent).toEqual([])
  })

  test("a call during a running navigation refreshes the entries when it settles", async () => {
    const { sent, app, onTodos, navigator: nav } = actionSetup(dataOr(() => answer({ type: "success", status: 200 })))
    await onTodos()
    let refreshed = 0
    app.asyncData!.onRefresh("k", async () => void refreshed++)
    const going = nav.navigate("/todos?page=3")
    const before = dataGets(sent)
    await nav.refresh()
    await nav.refresh()
    expect(refreshed).toBe(0)
    await going
    await settle()
    expect(refreshed).toBe(1)
    expect(dataGets(sent)).toBeGreaterThanOrEqual(before)
  })

  test("on the error page it stays a no-op", async () => {
    const { app, navigator: nav } = errorSetup()
    const original = console.error
    console.error = () => {}
    try {
      await nav.navigate("/guarded")
    } finally {
      console.error = original
    }
    let refreshed = 0
    app.asyncData!.onRefresh("k", async () => void refreshed++)
    await nav.refresh()
    await nav.refresh("k")
    expect(refreshed).toBe(0)
  })

  test("an entry the data answer primed is not read again", async () => {
    const sent: string[] = []
    history.replaceState(null, "", "/a")
    const app = testApp()
    navigator = makeNavigator({
      root,
      routes: [page("a", "/a", true)],
      baseURL: "/",
      app,
      route: {
        name: "a",
        path: "/a",
        fullPath: "/a",
        params: {},
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      payload: { route: "a", data: { a: {} }, state: {}, config: {}, serverRendered: true },
      adapter: { update: () => {} },
      fetch: async (input) => {
        sent.push(input)
        return jsonResponse({ routes: { a: {} }, async: { primed: { data: 1 } } })
      },
    })
    const hits: string[] = []
    app.asyncData!.onRefresh("primed", async () => void hits.push("primed"))
    app.asyncData!.onRefresh("live", async () => void hits.push("live"))
    await navigator!.refresh()
    expect(hits).toEqual(["live"])
    await navigator!.refresh()
    expect(hits).toEqual(["live", "live"])
  })
})

function searchSetup(search: StandardSchemaV1<Record<string, string | string[]>, unknown>) {
  const requests: string[] = []
  const posts = { ...page("posts", "/posts"), component: async () => ({ default: "posts", search }) }
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), posts],
    baseURL: "/",
    payload: { route: "posts", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update() {} },
    fetch: async (input) => (requests.push(input), routesAnswer({})),
  })
  return { requests }
}

test("searchQuery leaves out every key whose removal validates to the same search and keeps a value that differs", async () => {
  searchSetup(postsSearch)
  await navigator!.navigate("/posts")
  expect(navigator!.searchQuery({ page: 1 })).toBe("")
  expect(navigator!.searchQuery({ page: 1, tab: "a" })).toBe("tab=a")
  expect(navigator!.searchQuery({ page: 2, tab: "a" })).toBe("page=2&tab=a")
  expect(navigator!.searchQuery({ page: 1, junk: "x" })).toBe("junk=x")
  expect(navigator!.searchQuery({ page: "abc" })).toBe("page=abc")
  expect(navigator!.searchQuery({ tab: undefined, page: 3 })).toBe("page=3")
  expect(await navigator!.searchQueryAsync({ page: 1, tab: "a" })).toBe("tab=a")
})

test("with an asynchronous search schema searchQuery keeps the whole query and searchQueryAsync trims it", async () => {
  searchSetup(schemaOf(async (input) => postsSearch["~standard"].validate(input) as never))
  await navigator!.navigate("/posts")
  expect(navigator!.searchQuery({ page: 1, tab: "a" })).toBe("page=1&tab=a")
  expect(await navigator!.searchQueryAsync({ page: 1, tab: "a" })).toBe("tab=a")
})

test("navigate({ query }) and replace({ query }) write the trimmed result of the updater", async () => {
  searchSetup(postsSearch)
  await navigator!.navigate("/posts?page=3&tab=a")
  const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
  await router.navigate({ query: (prev) => ({ ...prev, page: 1 }) })
  expect(location.href).toBe("http://localhost/posts?tab=a")
  await router.replace({ query: () => ({ page: 1 }) })
  expect(location.href).toBe("http://localhost/posts")
})

test("the navigator reads and writes the search through the codec of app/search.ts", async () => {
  const encode = (value: Record<string, unknown>) =>
    Object.keys(value).length ? `q=${encodeURIComponent(JSON.stringify(value))}` : ""
  setSearchCodec(
    defineSearchCodec({
      parse: (search) => JSON.parse(decodeURIComponent(new URLSearchParams(search).get("q") ?? "{}")),
      stringify: encode,
    }),
  )
  try {
    searchSetup(postsSearch)
    await navigator!.navigate(`/posts?${encode({ page: 3, tab: "a" })}`)
    expect(navigator!.currentRoute.search).toEqual({ page: 3, tab: "a" })
    expect(navigator!.searchQuery({ page: 1, tab: "a" })).toBe(encode({ tab: "a" }))
    const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
    await router.navigate({ query: (prev) => ({ ...prev, page: 1 }) })
    expect(location.href).toBe(`http://localhost/posts?${encode({ tab: "a" })}`)
  } finally {
    setSearchCodec(undefined)
  }
})

test("navigate and replace carry the searchRetain keys of the page on screen unless the target sets them", async () => {
  const list = { ...page("list", "/list"), component: async () => ({ default: "list", searchRetain: ["view"] }) }
  const detail = page("detail", "/list/:id")
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), list, detail],
    baseURL: "/",
    payload: { route: "list", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update() {} },
    fetch: async () => routesAnswer({}),
  })
  await navigator!.navigate("/list?view=grid")
  const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
  await router.navigate("/list/a")
  expect(location.href).toBe("http://localhost/list/a?view=grid")
  await router.navigate("/list?view=grid")
  await router.navigate("/list/b?view=table")
  expect(location.href).toBe("http://localhost/list/b?view=table")
  await router.navigate("/list?view=grid")
  await router.replace("/list/c")
  expect(location.href).toBe("http://localhost/list/c?view=grid")
})

test("a link marked data-hamur-trim goes to its href without the keys at their default; an unmarked link is never rewritten", async () => {
  searchSetup(postsSearch)
  await navigator!.navigate("/posts?page=3")
  const anchor = (href: string, trim: boolean) => ({
    getAttribute: (name: string) => (name === "href" ? href : null),
    hasAttribute: (name: string) => trim && name === "data-hamur-trim",
  })
  const click = async (target: unknown, goesTo: string) => {
    Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
    for (const fn of documentListeners.get("click") ?? [])
      fn({ target: { closest: () => target }, button: 0, defaultPrevented: false, preventDefault() {} } as never)
    await until(() => location.href === goesTo && navigator!.get().state === "idle")
  }
  await click(anchor("/posts?page=1&tab=a", true), "http://localhost/posts?tab=a")
  expect(location.href).toBe("http://localhost/posts?tab=a")
  await click(anchor("/posts?page=1", true), "http://localhost/posts")
  expect(location.href).toBe("http://localhost/posts")
  await navigator!.navigate("/posts?page=3")
  await click(anchor("/posts?page=1", false), "http://localhost/posts?page=1")
  expect(location.href).toBe("http://localhost/posts?page=1")
  delete (globalThis as Record<string, unknown>).HTMLAnchorElement
})

test("the first page after a hard load is trimmed too, with no navigation before the write", async () => {
  searchSetup(postsSearch)
  const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
  history.replaceState(null, "", "/posts?page=3")
  await router.replace({ query: () => ({ page: 1 }) })
  expect(location.href).toBe("http://localhost/posts")
})

test("a schema that throws while a marked link is clicked falls back to the untrimmed href", async () => {
  const throwing = schemaOf((input) => {
    if (input.page === undefined) throw new Error("boom")
    return { value: { page: Number(input.page) } }
  })
  searchSetup(throwing as never)
  await navigator!.navigate("/posts?page=3")
  Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
  const target = {
    getAttribute: (name: string) => (name === "href" ? "/posts?page=1" : null),
    hasAttribute: (name: string) => name === "data-hamur-trim",
  }
  for (const fn of documentListeners.get("click") ?? [])
    fn({ target: { closest: () => target }, button: 0, defaultPrevented: false, preventDefault() {} } as never)
  await until(() => location.href === "http://localhost/posts?page=1" && navigator!.get().state === "idle")
  expect(location.href).toBe("http://localhost/posts?page=1")
  delete (globalThis as Record<string, unknown>).HTMLAnchorElement
})

test("updaters in the same tick chain on the search last requested, and a write overtaken by another navigation is dropped", async () => {
  searchSetup(postsSearch)
  await navigator!.navigate("/posts?page=3&tab=a")
  const router = createRouterApi({ navigator: navigator!, baseURL: "/" })
  await Promise.all([
    router.replace({ query: (prev) => ({ ...prev, tab: "b" }) }),
    router.replace({ query: (prev) => ({ ...prev, page: 5 }) }),
  ])
  expect(location.href).toBe("http://localhost/posts?page=5&tab=b")
  const write = router.replace({ query: (prev) => ({ ...prev, tab: "late" }) })
  await navigator!.navigate("/")
  await write
  expect(location.href).toBe("http://localhost/")
})

describe("route hooks", () => {
  function hookedPage(name: string, path: string, calls: string[], children: LazyRoute[] = []): LazyRoute {
    const record = (hook: string) => (route: { fullPath: string }) =>
      void calls.push(`${hook} ${name} ${route.fullPath}`)
    return {
      name,
      path,
      children,
      component: async () => ({
        default: name,
        onEnter: record("enter"),
        onStay: record("stay"),
        onLeave: record("leave"),
      }),
    }
  }

  function routeHookSetup(calls: string[], at = "/a/1") {
    history.replaceState(null, "", at)
    const routes = [
      hookedPage("dash", "/dash", calls, [hookedPage("dash-id", "/dash/:id", calls)]),
      hookedPage("a-id", "/a/:id", calls),
      hookedPage("b", "/b", calls),
    ]
    const params: Record<string, string> = at.startsWith("/a/") ? { id: at.split("/").at(-1)! } : {}
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: "a-id", data: {} },
      route: {
        name: at.startsWith("/a/") ? "a-id" : "b",
        path: at,
        fullPath: at,
        params,
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      adapter: { update: () => {} },
      fetch: async () => routesAnswer({}),
    })
    return navigator
  }

  test("/a/1 → /a/2 calls onStay of a-id once and no onEnter; /a/2 → /b calls onLeave of a-id with the route it had", async () => {
    const calls: string[] = []
    const nav = routeHookSetup(calls)
    await nav.navigate("/a/2")
    expect(calls).toEqual(["stay a-id /a/2"])
    await nav.navigate("/b")
    expect(calls).toEqual(["stay a-id /a/2", "leave a-id /a/2", "enter b /b"])
  })

  test("a parent that stays with the same own params gets no onStay; leaving the chain runs onLeave innermost first", async () => {
    const calls: string[] = []
    const nav = routeHookSetup(calls, "/b")
    navigatorReady(nav)
    await Bun.sleep(1)
    calls.length = 0
    await nav.navigate("/dash/1")
    expect(calls).toEqual(["leave b /b", "enter dash /dash/1", "enter dash-id /dash/1"])
    calls.length = 0
    await nav.navigate("/dash/2")
    expect(calls).toEqual(["stay dash-id /dash/2"])
    calls.length = 0
    await nav.navigate("/dash/2?tab=x")
    expect(calls).toEqual(["stay dash /dash/2?tab=x", "stay dash-id /dash/2?tab=x"])
    calls.length = 0
    await nav.navigate("/b")
    expect(calls).toEqual(["leave dash-id /dash/2?tab=x", "leave dash /dash/2?tab=x", "enter b /b"])
  })

  test("the first page runs onEnter after it mounted; a shallow query change runs onStay", async () => {
    const calls: string[] = []
    const nav = routeHookSetup(calls)
    navigatorReady(nav)
    await Bun.sleep(1)
    expect(calls).toEqual(["enter a-id /a/1"])
    await nav.navigate("/a/1?x=1", { shallow: true })
    expect(calls).toEqual(["enter a-id /a/1", "stay a-id /a/1?x=1"])
  })

  test("a hook that throws is logged and the navigation still commits", async () => {
    history.replaceState(null, "", "/b")
    const logged: unknown[] = []
    const original = console.error
    console.error = (error: unknown) => void logged.push(error)
    try {
      navigator = makeNavigator({
        root,
        routes: [
          {
            name: "b",
            path: "/b",
            children: [],
            component: async () => ({
              default: "b",
              onLeave: () => {
                throw new Error("leave failed")
              },
            }),
          },
          page("plain", "/plain"),
        ],
        baseURL: "/",
        payload: { route: "b", data: {} },
        route: {
          name: "b",
          path: "/b",
          fullPath: "/b",
          params: {},
          query: {},
          search: {},
          hash: "",
          meta: {},
          matched: [],
        },
        adapter: { update: () => {} },
        fetch: async () => routesAnswer({}),
      })
      await navigator.navigate("/b?x=1")
      await navigator.navigate("/plain")
    } finally {
      console.error = original
    }
    expect(location.href).toBe("http://localhost/plain")
    expect(navigator.currentRoute.name).toBe("plain")
    expect(logged.map((error) => (error as Error).message)).toEqual(["leave failed"])
  })
})

const getPost = serverFunctionStub<number, string>("1123456789abcdef", {
  method: "GET",
  url: "/_hamur/fn/1123456789abcdef",
})
const fnReads = (reads: Array<[string, unknown]>) =>
  new Response(stringify({ value: "ok", reads }), {
    headers: { "content-type": "application/json", "x-hamur-fn": "value" },
  })

test("the refresh after a mutation takes the primed reads in a load and a live entry; a navigation drops what is left", async () => {
  const routes = [
    { ...page("post", "/post", true), sharedLoader: async () => ({ load: () => getPost(1) }) },
    page("other", "/other", false),
  ]
  const { updates, app, navigator } = actionSetup(
    dataOr(() => answer({ type: "success", status: 200 })),
    { routes },
  )
  let entry: unknown
  app.asyncData!.onRefresh("k", async () => void (entry = await getPost(2)))
  const calls = stubFetch(({ url }) =>
    url.startsWith("/_hamur/fn/1123")
      ? fnValue("server")
      : fnReads([
          [asyncDataKey(getPost, 1), "primed one"],
          [asyncDataKey(getPost, 2), "primed two"],
          [asyncDataKey(getPost, 3), "unread"],
        ]),
  )
  await navigator.navigate("/post")
  expect(calls).toHaveLength(1)
  calls.length = 0
  updates.length = 0

  await addTodo("x")
  await navigator.refresh()
  expect(calls.map((call) => call.url)).toEqual(["/_hamur/fn/0123456789abcdef"])
  expect([updates.at(-1)?.data, entry]).toEqual([{ post: "primed one" }, "primed two"])

  await navigator.navigate("/other")
  calls.length = 0
  expect(await getPost(3)).toBe("server")
  expect(calls).toHaveLength(1)
})

describe("the status a handler sets reaches the navigation that called it", () => {
  const read = serverFunctionStub<number, string>("2123456789abcdef", {
    method: "GET",
    url: "/_hamur/fn/2123456789abcdef",
  })
  const valueAt = (status: number, value: unknown = "ok") =>
    new Response(stringify({ value }), {
      status,
      headers: { "content-type": "application/json", "x-hamur-fn": "value" },
    })
  const signalOf = (ctx: unknown) => (ctx as { signal: AbortSignal }).signal
  const statusRoutes = (gate?: Promise<void>): LazyRoute[] => [
    page("index", "/"),
    {
      ...page("tea", "/tea", true),
      sharedLoader: async (): Promise<LoaderModule> => ({ load: (ctx) => read(1, { signal: signalOf(ctx) }) }),
    },
    {
      ...page("fine", "/fine", true),
      sharedLoader: async (): Promise<LoaderModule> => ({ load: (ctx) => read(2, { signal: signalOf(ctx) }) }),
    },
    {
      ...page("late", "/late", true),
      sharedLoader: async (): Promise<LoaderModule> => ({
        load: async (ctx) => (await gate, read(3, { signal: signalOf(ctx) })),
      }),
    },
  ]
  function statusSetup(gate?: Promise<void>) {
    const shown: Array<{ route: string; status: unknown; data: unknown }> = []
    navigator = makeNavigator({
      root,
      routes: statusRoutes(gate),
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      app: testApp(),
      adapter: {
        update: (ctx) => void shown.push({ route: ctx.route.name, status: ctx.payload.status, data: ctx.payload.data }),
      },
    })
    return { shown, navigator }
  }

  test("a 2xx value keeps its value and its status; a 418 value is a status on the page, not an error; a 200 sets none", async () => {
    const { shown, navigator } = statusSetup()
    const statuses: Record<string, number> = { "1": 203, "2": 200 }
    stubFetch(({ url }) =>
      valueAt(
        statuses[new URL(url, "http://localhost").searchParams.get("input")!]!,
        `value ${new URL(url, "http://localhost").searchParams.get("input")}`,
      ),
    )
    await navigator.navigate("/tea")
    expect(shown.at(-1)).toEqual({ route: "tea", status: 203, data: { tea: "value 1" } })
    statuses["1"] = 418
    await navigator.navigate("/")
    await navigator.navigate("/tea?again")
    expect(shown.at(-1)).toEqual({ route: "tea", status: 418, data: { tea: "value 1" } })
    await navigator.navigate("/fine")
    expect(shown.at(-1)).toEqual({ route: "fine", status: undefined, data: { fine: "value 2" } })
  })

  test("an answer that comes after its navigation was replaced leaves the newer navigation's status alone", async () => {
    let open = () => {}
    const gate = new Promise<void>((resolve) => (open = resolve))
    const { shown, navigator } = statusSetup(gate)
    stubFetch(({ url }) => valueAt(url.includes("input=3") ? 418 : 200))
    const first = navigator.navigate("/late")
    await Bun.sleep(5)
    await navigator.navigate("/fine")
    open()
    await first
    await Bun.sleep(5)
    expect(shown.map((entry) => [entry.route, entry.status])).toEqual([["fine", undefined]])
  })
})

describe("route leave and update guards", () => {
  function guardSetup(at = "/a/1") {
    history.replaceState(null, "", at)
    const updates: string[] = []
    const routes = [
      { ...page("dash", "/dash"), children: [page("dash-id", "/dash/:id")] },
      page("a-id", "/a/:id"),
      page("b", "/b"),
    ]
    const name = at.startsWith("/a/") ? "a-id" : at.startsWith("/dash/") ? "dash-id" : "b"
    const params: Record<string, string> = name === "b" ? {} : { id: at.split("/").at(-1)! }
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: name, data: {} },
      route: { name, path: at, fullPath: at, params, query: {}, search: {}, hash: "", meta: {}, matched: [] },
      adapter: { update: (ctx) => void updates.push(ctx.route.fullPath) },
      fetch: async () => routesAnswer({}),
    })
    return { navigator, updates }
  }

  test("a leave guard returning false keeps the URL and the page on a link click, and undoes a pop with history.go", async () => {
    const { navigator, updates } = guardSetup("/b")
    await navigator.navigate("/a/1")
    const failures: string[] = []
    navigator.afterEach((to, _from, failure) => void failures.push(`${to.path} ${failure?.type}`))
    navigator.routeGuard("leave", "a-id", () => false)
    await navigator.navigate("/b")
    expect(location.href).toBe("http://localhost/a/1")
    expect(updates).toEqual(["/a/1"])
    pop("/b", { hamurKey: "first", hamurIndex: 0 })
    await until(() => failures.length === 2 && goes.length === 1)
    expect(goes).toEqual([1])
    expect(updates).toEqual(["/a/1"])
    expect(failures).toEqual(["/b cancelled", "/b cancelled"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("a pop fired after a page commits and before its scroll frame asks that page's leave guard", async () => {
    const { navigator, updates } = guardSetup("/b")
    let release = () => {}
    ;(globalThis as { requestAnimationFrame: unknown }).requestAnimationFrame = (fn: () => void) => void (release = fn)
    const asked: string[] = []
    navigator.routeGuard("leave", "a-id", () => (asked.push("a-id"), false))
    const navigation = navigator.navigate("/a/1")
    await until(() => updates.length === 1)
    expect(updates).toEqual(["/a/1"])
    pop("/b", { hamurKey: "first", hamurIndex: 0 })
    await until(() => goes.length === 1)
    expect(asked).toEqual(["a-id"])
    expect(updates).toEqual(["/a/1"])
    expect(goes).toEqual([1])
    release()
    await navigation
  })

  test("a navigation whose navigator is destroyed before its scroll frame ends there and reads no window scroll", async () => {
    const { navigator, updates } = guardSetup("/b")
    let release = () => {}
    ;(globalThis as { requestAnimationFrame: unknown }).requestAnimationFrame = (fn: () => void) => void (release = fn)
    const navigation = navigator.navigate("/a/1")
    await until(() => updates.length === 1)
    expect(updates).toEqual(["/a/1"])
    navigator.destroy()
    delete g.scrollX
    delete g.scrollY
    release()
    await navigation
  })

  test("leave guards run innermost first, then update guards outermost first, each with (to, from), before beforeEach", async () => {
    const { navigator } = guardSetup("/dash/1")
    const calls: string[] = []
    navigator.beforeEach(() => void calls.push("beforeEach"))
    navigator.routeGuard("leave", "dash", (to, from) => void calls.push(`leave dash ${from.path}→${to.path}`))
    navigator.routeGuard("leave", "dash-id", () => void calls.push("leave dash-id"))
    navigator.routeGuard("update", "dash", (to) => void calls.push(`update dash ${to.fullPath}`))
    navigator.routeGuard("update", "dash-id", (to) => void calls.push(`update dash-id ${to.fullPath}`))
    await navigator.navigate("/dash/2")
    expect(calls).toEqual(["update dash-id /dash/2", "beforeEach"])
    calls.length = 0
    await navigator.navigate("/dash/2?tab=x")
    expect(calls).toEqual(["update dash /dash/2?tab=x", "update dash-id /dash/2?tab=x", "beforeEach"])
    calls.length = 0
    await navigator.navigate("/b")
    expect(calls).toEqual(["leave dash-id", "leave dash /dash/2→/b", "beforeEach"])
  })

  test("a guard with no entry belongs to the leaf page on screen; a location redirects; the remover unregisters", async () => {
    const { navigator, updates } = guardSetup("/a/1")
    const remove = navigator.routeGuard("leave", undefined, (to) => (to.path === "/dash/1" ? "/b" : undefined))
    await navigator.navigate("/dash/1")
    expect(updates).toEqual(["/b"])
    await navigator.navigate("/a/1")
    remove()
    await navigator.navigate("/dash/1")
    expect(updates).toEqual(["/b", "/a/1", "/dash/1"])
  })

  test("an update guard runs for a shallow query change and can cancel it; a hash-only navigation runs none", async () => {
    const { navigator, updates } = guardSetup("/a/1")
    const seen: string[] = []
    navigator.routeGuard("update", "a-id", (to) => (seen.push(to.fullPath), to.query.x !== "2"))
    await navigator.navigate("/a/1?x=1", { shallow: true })
    await navigator.navigate("/a/1?x=2", { shallow: true })
    await navigator.navigate("/a/1?x=1#top")
    expect(seen).toEqual(["/a/1?x=1", "/a/1?x=2"])
    expect(updates).toEqual(["/a/1?x=1"])
    expect(location.href).toBe("http://localhost/a/1?x=1#top")
  })

  test("a guard that throws ends in a full load of the target when there is no error page", async () => {
    const { navigator } = guardSetup("/a/1")
    const original = console.error
    console.error = () => {}
    try {
      navigator.routeGuard("leave", "a-id", () => {
        throw new Error("no")
      })
      await navigator.navigate("/b")
    } finally {
      console.error = original
    }
    expect(assigned).toEqual(["http://localhost/b"])
  })
})

describe("blockers", () => {
  test("two blockers must both allow; each is asked with from, to and type", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    const asked: string[] = []
    let second = true
    navigator.block(({ from, to, type }) => (asked.push(`a ${type} ${from.path}→${to?.path}`), false))
    navigator.block(() => (asked.push("b"), second))
    await navigator.navigate("/plain")
    expect(asked).toEqual(["a goto /→/plain", "b"])
    expect(updates).toEqual([])
    expect(location.href).toBe("http://localhost/")
    second = false
    await navigator.navigate("/plain")
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
  })

  test("a promise is awaited: true keeps the page, false lets the navigation go; a form's navigation is never blocked", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    let answer: (block: boolean) => void = () => {}
    const remove = navigator.block(() => new Promise<boolean>((resolve) => (answer = resolve)))
    const first = navigator.navigate("/plain")
    await Bun.sleep(1)
    answer(true)
    await first
    expect(updates).toEqual([])
    const second = navigator.navigate("/plain")
    await Bun.sleep(1)
    answer(false)
    await second
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
    remove()
    navigator.block(() => true)
    submitForm(fakeForm({ action: "/login" }, [["q", "x"]]))
    await settle()
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/login"])
  })

  test("a blocked pop is undone with history.go before the answer, and repeated once the blockers let it go", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    await navigator.navigate("/plain")
    const plain = entry()
    let answer: (block: boolean) => void = () => {}
    navigator.block(() => new Promise<boolean>((resolve) => (answer = resolve)))
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    expect(goes).toEqual([1])
    pop("/plain", plain)
    answer(true)
    await Bun.sleep(5)
    expect(goes).toEqual([1])
    expect(location.href).toBe("http://localhost/plain")
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    pop("/plain", plain)
    answer(false)
    await Bun.sleep(1)
    expect(goes).toEqual([1, 1, -1])
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await until(() => updates.length === 2 && navigator.get().state === "idle")
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/"])
    expect(navigator.canGoBack()).toBe(false)
  })

  test("a blocker also holds a navigation that would be a full load", async () => {
    const { navigator } = setup(async () => routesAnswer({}))
    navigator.block(({ to }) => to === null)
    await navigator.navigate("/missing")
    expect(assigned).toEqual([])
  })
})

describe("useBlocker's store", () => {
  test("blocked, then reset() keeps the page; blocked, then proceed() navigates and ends unblocked", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    let dirty = true
    const store = createBlocker(() => dirty)
    const states: string[] = []
    store.subscribe(() => states.push(`${store.get().state} ${store.get().location?.path ?? ""}`.trim()))
    const stop = store.start()
    const first = navigator.navigate("/plain")
    await Bun.sleep(1)
    expect(store.get().state).toBe("blocked")
    store.get().reset()
    await first
    expect(updates).toEqual([])
    const second = navigator.navigate("/plain")
    await Bun.sleep(1)
    store.get().proceed()
    await second
    await Bun.sleep(1)
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
    expect(states).toEqual(["blocked /plain", "unblocked", "blocked /plain", "proceeding /plain", "unblocked"])
    dirty = false
    await navigator.navigate("/login")
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/login"])
    stop()
  })

  const unloadEvent = () => {
    let prevented = 0
    const event = { preventDefault: () => void prevented++ }
    for (const fn of windowListeners.get("beforeunload") ?? []) fn(event as never)
    return prevented
  }
  const removableWindowListeners = () => {
    ;(globalThis as { removeEventListener: unknown }).removeEventListener = (type: string, fn: never) =>
      void windowListeners.set(
        type,
        (windowListeners.get(type) ?? []).filter((listener) => listener !== fn),
      )
  }

  test("the beforeunload listener is there only while shouldBlock holds for type leave; beforeUnload: false adds none", () => {
    removableWindowListeners()
    setup(async () => routesAnswer({}))
    const own = windowListeners.get("beforeunload")!.length
    const asked: string[] = []
    let dirty = false
    const store = createBlocker({ shouldBlock: ({ type, to }) => (asked.push(`${type} ${to}`), dirty) })
    const stop = store.start()
    const quiet = createBlocker({ shouldBlock: () => true, beforeUnload: false }).start()
    expect(windowListeners.get("beforeunload")!.length).toBe(own)
    expect(unloadEvent()).toBe(0)
    dirty = true
    store.sync()
    expect(windowListeners.get("beforeunload")!.length).toBe(own + 1)
    expect(unloadEvent()).toBe(1)
    dirty = false
    for (const fn of documentListeners.get("input") ?? []) fn({} as never)
    expect(windowListeners.get("beforeunload")!.length).toBe(own)
    expect(new Set(asked)).toEqual(new Set(["leave null"]))
    dirty = true
    store.sync()
    stop()
    quiet()
    expect(windowListeners.get("beforeunload")!.length).toBe(own)
  })

  test("a native form submission's unload asks nothing; the next unload asks again", () => {
    removableWindowListeners()
    setup(async () => routesAnswer({}))
    const stop = createBlocker({ shouldBlock: () => true }).start()
    submitForm(fakeForm({ method: "post", action: "https://elsewhere.test/pay" }))
    expect(unloadEvent()).toBe(0)
    expect(unloadEvent()).toBe(1)
    const prevented = submitForm(fakeForm({ method: "post", action: "https://elsewhere.test/pay" }))
    prevented.preventDefault()
    expect(unloadEvent()).toBe(1)
    stop()
  })

  test("a blocked navigation that another navigation supersedes leaves the store unblocked", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    const store = createBlocker(({ to }) => to?.path === "/plain")
    const stop = store.start()
    void navigator.navigate("/plain")
    await Bun.sleep(1)
    expect(store.get().state).toBe("blocked")
    await navigator.navigate("/login")
    await Bun.sleep(1)
    expect(store.get().state).toBe("unblocked")
    expect(updates.map((update) => update.path)).toEqual(["/login"])
    void navigator.navigate("/plain")
    await Bun.sleep(1)
    expect(store.get().state).toBe("blocked")
    await navigator.refresh()
    await Bun.sleep(1)
    expect(store.get().state).toBe("unblocked")
    stop()
  })
})

describe("blockers and history", () => {
  test("a redirect after a navigation the blockers let go is not asked again", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    const asked: string[] = []
    navigator.block(({ to }) => (asked.push(to!.path), false))
    navigator.beforeEach((to) => (to.path === "/plain" ? "/login" : undefined))
    await navigator.navigate("/plain")
    expect(asked).toEqual(["/plain"])
    expect(updates.map((update) => update.path)).toEqual(["/login"])
  })

  test("useNavigation stays idle while a blocker's promise is open", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    let answer: (block: boolean) => void = () => {}
    navigator.block(() => new Promise<boolean>((resolve) => (answer = resolve)))
    const seen: string[] = []
    navigator.subscribe(() => void seen.push(navigator.get().state))
    const going = navigator.navigate("/plain")
    await Bun.sleep(1)
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
    answer(false)
    await going
    expect(updates.map((update) => update.path)).toEqual(["/plain"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("the replay of a blocked pop waits for the undo's popstate", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    await navigator.navigate("/plain")
    const plain = entry()
    let answer: (block: boolean) => void = () => {}
    navigator.block(() => new Promise<boolean>((resolve) => (answer = resolve)))
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    expect(goes).toEqual([1])
    answer(false)
    await Bun.sleep(5)
    expect(goes).toEqual([1])
    pop("/plain", plain)
    await Bun.sleep(1)
    expect(goes).toEqual([1, -1])
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await until(() => updates.length === 2 && navigator.get().state === "idle")
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("a navigation that starts before the undo lands drops the replay; a late replay popstate does not navigate", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    await navigator.navigate("/plain")
    let answer: (block: boolean) => void = () => {}
    const remove = navigator.block(({ to }) =>
      to?.path === "/" ? new Promise<boolean>((resolve) => (answer = resolve)) : false,
    )
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    answer(false)
    await navigator.navigate("/login")
    pop("/login", entry())
    await Bun.sleep(5)
    expect(goes).toEqual([1])
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/login"])

    await navigator.navigate("/plain")
    const again = entry()
    goes.length = 0
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await Bun.sleep(1)
    pop("/plain", again)
    answer(false)
    await Bun.sleep(1)
    expect(goes).toEqual([again.hamurIndex, -again.hamurIndex])
    remove()
    await navigator.navigate("/fast")
    pop("/", { hamurKey: "i", hamurIndex: 0 })
    await until(() => updates.length === 4 && navigator.get().state === "idle")
    expect(updates.map((update) => update.path)).toEqual(["/plain", "/login", "/plain", "/fast"])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("a guard that throws during a shallow navigation calls onError and shows the error page", async () => {
    history.replaceState(null, "", "/a/1")
    const updates: string[] = []
    navigator = makeNavigator({
      root,
      routes: [page("a-id", "/a/:id")],
      errorPage: "E",
      baseURL: "/",
      payload: { route: "a-id", data: {} },
      route: {
        name: "a-id",
        path: "/a/1",
        fullPath: "/a/1",
        params: { id: "1" },
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      adapter: { update: (ctx) => void updates.push(ctx.route.name) },
      fetch: async () => routesAnswer({}),
    })
    const seen: unknown[] = []
    navigator.onError((error, to) => void seen.push([error.message, to?.fullPath]))
    navigator.routeGuard("update", "a-id", () => {
      throw new Error("guard broke")
    })
    const original = console.error
    console.error = () => {}
    try {
      await navigator.navigate("/a/1?x=1", { shallow: true })
      await Bun.sleep(5)
    } finally {
      console.error = original
    }
    expect(seen).toEqual([["guard broke", "/a/1?x=1"]])
    expect(updates).toEqual(["error"])
    expect(location.href).toBe("http://localhost/a/1?x=1")
    expect(assigned).toEqual([])
  })
})

describe("redirects that load the document or replace the entry", () => {
  test("a data answer with document: true is location.assign of the target and renders nothing", async () => {
    const { updates, navigator } = setup(async () => jsonResponse({ redirect: "/login", document: true }))
    await navigator.navigate("/fast")
    expect(assigned).toEqual(["http://localhost/login"])
    expect(updates).toEqual([])
  })

  test("a data answer with document and replace is location.replace", async () => {
    const { updates, navigator } = setup(async () =>
      jsonResponse({ redirect: "/login", document: true, replace: true }),
    )
    await navigator.navigate("/fast")
    expect(assigned).toEqual(["replace http://localhost/login"])
    expect(updates).toEqual([])
  })

  test("a data answer with replace: true navigates with history.replaceState, not pushState", async () => {
    const { updates, navigator } = setup(async () => jsonResponse({ redirect: "/login", replace: true }))
    const length = history.length
    await navigator.navigate("/fast")
    expect(updates).toEqual([{ route: "login", data: {}, path: "/login" }])
    expect(history.length).toBe(length)
    expect(assigned).toEqual([])
  })

  test("a client middleware redirect(to, { document: true }) is location.assign and one with { replace: true } replaces the entry", async () => {
    for (const options of [{ document: true }, { document: true, replace: true }, { replace: true }] as const) {
      install()
      const updates: string[] = []
      navigator = makeNavigator({
        root,
        routes: [
          page("index", "/"),
          page("login", "/login"),
          {
            ...page("fast", "/fast", true),
            component: async () => ({ default: "fast", meta: { middleware: [() => redirect("/login", options)] } }),
          },
        ],
        baseURL: "/",
        payload: {},
        adapter: { update: (ctx) => void updates.push(ctx.route.path) },
        fetch: async () => routesAnswer({}),
      })
      await navigator.navigate("/")
      const length = history.length
      await navigator.navigate("/fast")
      if ("document" in options) {
        expect(assigned).toEqual(["replace" in options ? "replace http://localhost/login" : "http://localhost/login"])
        expect(updates).toEqual(["/"])
      } else {
        expect(assigned).toEqual([])
        expect(updates).toEqual(["/", "/login"])
        expect(history.length).toBe(length)
      }
      navigator.destroy()
      navigator = undefined
    }
  })

  test("redirect() carries the flags on the HamurRedirect and leaves them off otherwise", () => {
    expect(redirect("/a", { document: true, replace: true })).toMatchObject({ to: "/a", document: true, replace: true })
    expect("document" in redirect("/a")).toBe(false)
    expect("replace" in redirect("/a", 301)).toBe(false)
  })
})

describe("more navigate() options", () => {
  function loadsSetup() {
    const runs = { layout: 0, a: 0, b: 0 }
    const refreshed: string[] = []
    const app = testApp()
    const routes: LazyRoute[] = [
      {
        name: "a",
        path: "/a",
        hasLoader: true,
        component: async () => ({ default: "a" }),
        sharedLoader: async () => ({ load: ({ depends }: LoaderContext) => (depends("posts"), { a: ++runs.a }) }),
        children: [],
      },
      {
        name: "b",
        path: "/b",
        hasLoader: true,
        component: async () => ({ default: "b" }),
        sharedLoader: async () => ({ load: ({ depends }: LoaderContext) => (depends("users"), { b: ++runs.b }) }),
        children: [],
      },
    ]
    history.replaceState(null, "", "/a")
    const nav = makeNavigator({
      root,
      routes,
      app,
      layouts: { default: async () => ({ default: "D" }) },
      layoutLoaders: ["default"],
      layoutSharedLoaders: {
        default: async () => ({ load: ({ depends }: LoaderContext) => (depends("users"), { run: ++runs.layout }) }),
      },
      baseURL: "/",
      route: {
        name: "a",
        path: "/a",
        fullPath: "/a",
        params: {},
        query: {},
        search: {},
        hash: "",
        meta: {},
        matched: [],
      },
      payload: {
        route: "a",
        data: { "layout:default": { run: 0 }, a: { a: 0 } },
        state: {},
        config: {},
        serverRendered: true,
      },
      adapter: { update: () => {} },
    })
    navigator = nav
    app.asyncData!.onRefresh("one", async () => void refreshed.push("one"))
    app.asyncData!.onRefresh("two", async () => void refreshed.push("two"))
    return { nav, runs, refreshed }
  }

  test("navigate(location.pathname, { refreshAll: true }) re-runs every loader, the kept layout's included, and refreshes every mounted async-data entry", async () => {
    const { nav, runs, refreshed } = loadsSetup()
    await nav.navigate("/b")
    await settle()
    expect([runs.layout, runs.a, runs.b, refreshed.length]).toEqual([0, 0, 1, 0])
    await nav.navigate(new URL(location.href).pathname, { refreshAll: true })
    await settle()
    expect([runs.layout, runs.b, refreshed.sort()]).toEqual([1, 2, ["one", "two"]])
    await nav.navigate(new URL(location.href).pathname)
    await settle()
    expect(refreshed).toHaveLength(2)
  })

  test("refresh: [key] re-runs only the kept loaders that depend on that key", async () => {
    const { nav, runs } = loadsSetup()
    await nav.refresh()
    await settle()
    expect(runs.layout).toBe(1)
    await nav.navigate("/b", { refresh: ["nothing"] })
    await settle()
    expect([runs.layout, runs.b]).toEqual([1, 1])
    await nav.navigate("/a", { refresh: ["posts"] })
    await settle()
    expect(runs.layout).toBe(1)
    await nav.navigate("/b", { refresh: ["users"] })
    await settle()
    expect(runs.layout).toBe(2)
  })

  test("disableScrollHandling() in onAfterNavigate leaves the scroll, in onNavigate the navigation never scrolls, and outside a navigation it does nothing", async () => {
    const { navigator } = setup(async () => routesAnswer({}))
    ;(globalThis as { scrollTo: (x: number, y: number) => void }).scrollTo = (x, y) => {
      scrolled.push([x, y])
      Object.assign(globalThis, { scrollX: x, scrollY: y })
    }
    Object.assign(globalThis, { scrollY: 300 })
    disableScrollHandling()
    const remove = navigator.onAfterNavigate(() => disableScrollHandling())
    await navigator.navigate("/plain")
    expect(scrollY).toBe(300)
    expect(scrolled).toEqual([
      [0, 0],
      [0, 300],
    ])
    remove()
    scrolled.length = 0
    navigator.onNavigate(() => disableScrollHandling())
    await navigator.navigate("/login")
    expect(scrolled).toEqual([])
    expect(scrollY).toBe(300)
  })

  test("keepFocus leaves the focus on the element that had it", async () => {
    const field = { focus: () => void focused.push("field") }
    const focused: string[] = []
    ;(document as { activeElement?: unknown }).activeElement = field
    const { navigator, updates } = setup(async () => routesAnswer({}))
    await navigator.navigate("/plain", { keepFocus: true })
    expect(updates.map((update) => update.route)).toEqual(["plain"])
    expect(document.activeElement).toBe(field as never)
    expect(focused).toEqual([])
  })
})

describe("route boundaries", () => {
  const boundary = async () => ({ default: "DashError" })
  function boundarySetup(child: Partial<LazyRoute>, answer: () => Response, app = testApp()) {
    const updates: Array<{
      route: string
      ids: string[]
      data: unknown
      status: unknown
      boundary: unknown
      error: unknown
    }> = []
    const errors: unknown[] = []
    app.hooks!.hook("page:error", (error) => void errors.push(error))
    const dash: LazyRoute = {
      ...page("dash", "/dash", true),
      error: boundary,
      children: [{ ...page("dash-broken", "/dash/broken", true), error: boundary, ...child }],
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), page("login", "/login"), dash],
      errorPage: "E",
      baseURL: "/",
      payload: {},
      app,
      adapter: {
        update: (ctx) =>
          void updates.push({
            route: ctx.route.name,
            ids: ctx.tree.components.map((entry) => entry.id),
            data: ctx.payload.data,
            status: ctx.payload.status,
            boundary: ctx.payload.boundary,
            error: ctx.tree.components.at(-1)!.props?.error,
          }),
      },
      fetch: async () => answer(),
    })
    return { updates, app, errors, navigator }
  }
  const quiet = async (run: () => Promise<void>) => {
    const original = console.error
    console.error = () => {}
    try {
      await run()
    } finally {
      console.error = original
    }
  }

  test("a child load's error renders the boundary in its place below the parent with its data; the next navigation clears it", () =>
    quiet(async () => {
      const { updates, app, errors, navigator } = boundarySetup({}, () =>
        jsonResponse({
          routes: { dash: { nav: "n" }, "dash-broken": { error: createError({ status: 500, message: "broken" }) } },
        }),
      )
      await navigator.navigate("/dash/broken")
      const error = { status: 500, message: "broken", route: "dash-broken", url: "/dash/broken" }
      expect(updates).toEqual([
        {
          route: "dash-broken",
          ids: ["dash", "dash-broken:error"],
          data: { dash: { nav: "n" } },
          status: 500,
          boundary: { id: "dash-broken:error", error },
          error,
        },
      ])
      expect(location.href).toBe("http://localhost/dash/broken")
      expect(app.error!.get()).toBeUndefined()
      expect(errors).toHaveLength(1)
      await navigator.navigate("/")
      expect(updates.at(-1)!.ids).toEqual(["index"])
      expect(updates.at(-1)!.boundary).toBeUndefined()
    }))

  test("a boundary writes no canonical or og:url, and the next page writes them again", () =>
    quiet(async () => {
      const created = createHead()
      const head: Head = { ...created, apply() {} }
      const app = testApp({ head, config: { public: {}, site: { url: "https://example.com" } } })
      syncSiteHead(head, siteConfigOf(app), { baseURL: "/", pathname: "/", search: "" }, true)
      const { navigator } = boundarySetup(
        {},
        () =>
          jsonResponse({
            routes: { dash: { nav: "n" }, "dash-broken": { error: createError({ status: 500, message: "broken" }) } },
          }),
        app,
      )
      expect(head.render().head.join("")).toContain('rel="canonical"')
      await navigator.navigate("/dash/broken")
      const shown = head.render().head.join("")
      expect(shown).not.toContain("canonical")
      expect(shown).not.toContain("og:url")
      expect(shown).toContain("og:type")
      await navigator.navigate("/")
      expect(head.render().head.join("")).toContain('<link rel="canonical" href="https://example.com/"')
    }))

  test("a route middleware's throw renders the boundary of its route; a redirect from the load is followed", () =>
    quiet(async () => {
      const guarded = {
        component: async () => ({
          default: "dash-broken",
          meta: {
            middleware: [
              () => {
                throw createError({ status: 403, message: "no" })
              },
            ],
          },
        }),
      }
      const { updates } = boundarySetup(guarded, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
      await navigator!.navigate("/dash/broken")
      expect(updates.map((update) => [update.ids, update.status])).toEqual([[["dash", "dash-broken:error"], 403]])
      navigator!.destroy()
      const redirected = boundarySetup({}, () => jsonResponse({ redirect: "/login" }))
      await redirected.navigator.navigate("/dash/broken")
      expect(redirected.updates.map((update) => update.route)).toEqual(["login"])
    }))

  test("a paint of a superseded boundary that rejects late does nothing", () =>
    quiet(async () => {
      const ids: string[][] = []
      let fail: (error: unknown) => void = () => {}
      const dash: LazyRoute = {
        ...page("dash", "/dash", true),
        error: boundary,
        children: [{ ...page("dash-broken", "/dash/broken", true), error: boundary }],
      }
      navigator = makeNavigator({
        root,
        routes: [page("index", "/"), dash],
        errorPage: "E",
        baseURL: "/",
        payload: {},
        adapter: {
          update: (ctx) => {
            const shown = ctx.tree.components.map((entry) => entry.id)
            ids.push(shown)
            return shown.includes("dash-broken:error")
              ? new Promise<void>((_resolve, reject) => (fail = reject))
              : undefined
          },
        },
        fetch: async () =>
          jsonResponse({
            routes: { dash: { nav: "n" }, "dash-broken": { error: createError({ status: 500, message: "broken" }) } },
          }),
      })
      const first = navigator.navigate("/dash/broken")
      await until(() => ids.length === 1)
      expect(ids).toEqual([["dash", "dash-broken:error"]])
      await navigator.navigate("/")
      fail(new Error("late"))
      await first.catch(() => {})
      await Bun.sleep(5)
      expect(ids).toEqual([["dash", "dash-broken:error"], ["index"]])
      expect(location.href).toBe("http://localhost/")
      expect(assigned).toEqual([])
    }))

  test("a payload file's data of the failing route and below stays out of the boundary's payload", () =>
    quiet(async () => {
      const guarded = {
        component: async () => ({
          default: "dash-broken",
          meta: {
            middleware: [
              () => {
                throw createError({ status: 403, message: "no" })
              },
            ],
          },
        }),
      }
      const { updates } = boundarySetup(guarded, () =>
        payloadAnswer("dash-broken", { data: { dash: { nav: "n" }, "dash-broken": { secret: 1 } } }),
      )
      setPrerenderedData(true)
      setBuildId("b1")
      try {
        await navigator!.navigate("/dash/broken")
      } finally {
        staticCleanup()
      }
      expect(updates.map((update) => [update.ids, update.data])).toEqual([
        [["dash", "dash-broken:error"], { dash: { nav: "n" } }],
      ])
    }))

  test("a fatal error shows the app error page", () =>
    quiet(async () => {
      const { updates, app } = boundarySetup({}, () =>
        jsonResponse({
          routes: {
            dash: { nav: "n" },
            "dash-broken": { error: createError({ status: 500, message: "down", fatal: true }) },
          },
        }),
      )
      await navigator!.navigate("/dash/broken")
      expect(updates.map((update) => update.ids)).toEqual([["error"]])
      expect(app.error!.get()).toEqual({ status: 500, message: "down", route: "dash-broken", url: "/dash/broken" })
    }))

  test("notFound() in the failing route's load renders its boundary with 404 below the parent; the next navigation clears it", () =>
    quiet(async () => {
      const missing = { sharedLoader: async () => ({ load: () => notFound("No dash 7") }) }
      const { updates, app } = boundarySetup(missing, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
      await navigator!.navigate("/dash/broken")
      const error = { status: 404, message: "No dash 7", route: "dash-broken", url: "/dash/broken" }
      expect(updates).toEqual([
        {
          route: "dash-broken",
          ids: ["dash", "dash-broken:error"],
          data: { dash: { nav: "n" } },
          status: 404,
          boundary: { id: "dash-broken:error", error },
          error,
        },
      ])
      expect(location.href).toBe("http://localhost/dash/broken")
      expect(app.error!.get()).toBeUndefined()
      await navigator!.navigate("/")
      expect(updates.at(-1)!.ids).toEqual(["index"])
    }))

  test("notFound() under a not-found component renders it, not the route boundary, in the failing route's place; another status keeps the boundary", () =>
    quiet(async () => {
      const missing = {
        notFound: async () => ({ default: "DashMissing" }),
        sharedLoader: async () => ({ load: () => notFound("No dash 7") }),
      }
      const { updates } = boundarySetup(missing, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
      await navigator!.navigate("/dash/broken")
      const error = { status: 404, message: "No dash 7", route: "dash-broken", url: "/dash/broken" }
      expect(updates).toEqual([
        {
          route: "dash-broken",
          ids: ["dash", "dash-broken:not-found"],
          data: { dash: { nav: "n" } },
          status: 404,
          boundary: { id: "dash-broken:not-found", error },
          error,
        },
      ])
      navigator!.destroy()
      const denied = boundarySetup(
        { notFound: async () => ({ default: "DashMissing" }), sharedLoader: async () => ({ load: () => forbidden() }) },
        () => jsonResponse({ routes: { dash: { nav: "n" } } }),
      )
      await denied.navigator.navigate("/dash/broken")
      expect(denied.updates.map((update) => [update.ids, update.status])).toEqual([
        [["dash", "dash-broken:error"], 403],
      ])
    }))

  test("unauthorized() in a route middleware renders the boundary of its route with 401", () =>
    quiet(async () => {
      const guarded = {
        component: async () => ({ default: "dash-broken", meta: { middleware: [() => unauthorized()] } }),
      }
      const { updates } = boundarySetup(guarded, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
      await navigator!.navigate("/dash/broken")
      expect(updates.map((update) => [update.ids, update.status, update.error])).toEqual([
        [
          ["dash", "dash-broken:error"],
          401,
          { status: 401, message: "Unauthorized", route: "dash-broken", url: "/dash/broken" },
        ],
      ])
    }))

  test("permanentRedirect from a load, thrown or returned, and from a route middleware is followed, not caught", () =>
    quiet(async () => {
      const children: Array<Partial<LazyRoute>> = [
        {
          sharedLoader: async () => ({
            load: () => {
              throw permanentRedirect("/login")
            },
          }),
        },
        { sharedLoader: async () => ({ load: () => permanentRedirect("/login") }) },
        {
          component: async () => ({
            default: "dash-broken",
            meta: { middleware: [() => permanentRedirect("/login")] },
          }),
        },
      ]
      for (const child of children) {
        navigator?.destroy()
        const { updates } = boundarySetup(child, () => jsonResponse({ routes: { dash: { nav: "n" } } }))
        await navigator!.navigate("/dash/broken")
        expect(updates.map((update) => update.route)).toEqual(["login"])
        expect(location.href).toBe("http://localhost/login")
      }
    }))
})

describe("pending components", () => {
  const PENDING_MS = 1000
  const pending = async () => ({ default: "DashPending" })
  const loading = (ms: number, value: unknown) => ({
    hasLoader: true,
    sharedLoader: async () => ({ load: () => new Promise((resolve) => setTimeout(() => resolve(value), ms)) }),
  })
  const flush = async () => {
    for (let i = 0; i < 40; i++) await crypto.subtle.digest("SHA-256", new Uint8Array(1))
  }
  const advance = async (ms: number) => {
    for (let passed = 0; passed < ms; passed += 50) {
      // A navigation sets its load's timer only after its modules loaded; moving the clock first would start the load late.
      await flush()
      jest.advanceTimersByTime(Math.min(50, ms - passed))
      await flush()
    }
  }
  afterEach(() => void jest.useRealTimers())

  async function pendingSetup(extra: Partial<NavigatorOptions> = {}) {
    const updates: Array<{ route: string; ids: string[]; pending: unknown; data: unknown }> = []
    const dash: LazyRoute = {
      ...page("dash", "/dash"),
      children: [
        { ...page("dash-a", "/dash/a"), pending },
        { ...page("dash-slow", "/dash/slow"), pending, ...loading(2000, { slow: 1 }) },
        { ...page("dash-quick", "/dash/quick"), pending, ...loading(500, { quick: 1 }) },
        { ...page("dash-blocked", "/dash/blocked"), pending, ...loading(2000, {}) },
        { ...page("dash-t300", "/dash/t300"), pending, ...loading(300, { t: 300 }) },
        { ...page("dash-t1200", "/dash/t1200"), pending, ...loading(1200, { t: 1200 }) },
        { ...page("dash-n1200", "/dash/n1200"), ...loading(1200, { n: 1200 }) },
        { ...page("dash-r1200", "/dash/r1200"), ...loading(1200, { r: 1200 }) },
        { ...page("dash-n300", "/dash/n300"), ...loading(300, { n: 300 }) },
        {
          ...page("dash-late", "/dash/late"),
          pending: () => new Promise((resolve) => setTimeout(resolve, 1500)).then(() => ({ default: "LatePending" })),
          ...loading(1200, {}),
        },
        {
          ...page("dash-race", "/dash/race"),
          pending: () => new Promise((resolve) => setTimeout(resolve, 1020)).then(() => ({ default: "RacePending" })),
          ...loading(1010, {}),
        },
        {
          ...page("dash-m0", "/dash/m0"),
          component: async () => ({ default: "dash-m0", meta: { pendingMinMs: 0 } }),
          ...loading(1200, {}),
        },
        {
          ...page("dash-m800", "/dash/m800"),
          component: async () => ({ default: "dash-m800", meta: { pendingMinMs: 800 } }),
          ...loading(1200, {}),
        },
      ],
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), dash],
      baseURL: "/",
      payload: {},
      adapter: {
        update: (ctx) =>
          void updates.push({
            route: ctx.route.name,
            ids: ctx.tree.components.map((entry) => entry.id),
            pending: ctx.tree.components.at(-1)!.pending,
            data: ctx.payload.data,
          }),
      },
      ...extra,
    })
    await navigator.navigate("/dash/a")
    updates.length = 0
    jest.useFakeTimers()
    return { updates, navigator }
  }

  test("a 2 s load shows the pending tree inside the parent at 1 s, with the route on screen, then the page at 2 s", async () => {
    const { updates, navigator } = await pendingSetup()
    const states: NavigationState[] = []
    navigator.subscribe(() => states.push(navigator.get()))
    const done = navigator.navigate("/dash/slow")
    await advance(PENDING_MS - 50)
    expect(updates).toEqual([])
    await advance(50)
    expect(updates).toEqual([{ route: "dash-a", ids: ["dash", "dash-slow:pending"], pending: true, data: {} }])
    expect(location.href).toBe("http://localhost/dash/a")
    expect(navigator.get()).toMatchObject({ state: "loading", to: "/dash/slow" })
    await advance(1000)
    expect(updates.slice(1)).toEqual([
      { route: "dash-slow", ids: ["dash", "dash-slow"], pending: undefined, data: { "dash-slow": { slow: 1 } } },
    ])
    await advance(100)
    await done
    expect(location.href).toBe("http://localhost/dash/slow")
    expect(states.at(-1)).toEqual({ state: "idle", pending: false })
  })

  test("a 500 ms load never shows it", async () => {
    const { updates, navigator } = await pendingSetup()
    const done = navigator.navigate("/dash/quick")
    await advance(3000)
    await done
    expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-quick"]])
  })

  test("a newer navigation cancels the older one's pending tree before and after it shows", async () => {
    const { updates, navigator } = await pendingSetup()
    const first = navigator.navigate("/dash/slow").catch(() => {})
    await advance(500)
    const second = navigator.navigate("/dash/quick")
    await advance(3000)
    await Promise.all([first, second])
    expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-quick"]])

    updates.length = 0
    const third = navigator.navigate("/dash/slow").catch(() => {})
    await advance(PENDING_MS)
    expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-slow:pending"]])
    const fourth = navigator.navigate("/dash/a")
    await advance(3000)
    await Promise.all([third, fourth])
    expect(updates.map((update) => update.ids)).toEqual([
      ["dash", "dash-slow:pending"],
      ["dash", "dash-a"],
    ])
    expect(location.href).toBe("http://localhost/dash/a")
  })

  test("a navigation cancelled after another one's pending tree showed paints the page on screen again", async () => {
    const { updates, navigator } = await pendingSetup()
    navigator.beforeEach((to) => to.path !== "/dash/blocked")
    const first = navigator.navigate("/dash/slow").catch(() => {})
    await advance(PENDING_MS)
    const second = navigator.navigate("/dash/blocked").catch(() => {})
    await advance(3000)
    await Promise.all([first, second])
    expect(updates.map((update) => [update.route, update.ids])).toEqual([
      ["dash-a", ["dash", "dash-slow:pending"]],
      ["dash-a", ["dash", "dash-a"]],
    ])
    expect(location.href).toBe("http://localhost/dash/a")
  })

  test("a popstate back to the page on screen while another page's pending tree shows paints that page again", async () => {
    const { updates, navigator } = await pendingSetup()
    const onA = history.state
    pop("/dash/slow", { hamurKey: "z", hamurIndex: 5 })
    await advance(PENDING_MS)
    expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-slow:pending"]])
    pop("/dash/a", onA)
    await advance(3000)
    expect(updates.at(-1)).toMatchObject({ route: "dash-a", ids: ["dash", "dash-a"] })
    expect(updates.at(-1)!.pending).toBeUndefined()
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  })

  test("the pending place is cut against the page painted last, even while its paint is still settling", async () => {
    const updates: string[][] = []
    const dash: LazyRoute = {
      ...page("dash", "/dash"),
      children: [
        { ...page("dash-b", "/dash/b"), pending },
        { ...page("dash-c", "/dash/c"), pending, ...loading(2000, {}) },
      ],
    }
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), dash],
      baseURL: "/",
      payload: {},
      adapter: {
        update: (ctx) => {
          const ids = ctx.tree.components.map((entry) => entry.id)
          updates.push(ids)
          return ids.includes("dash-b") ? new Promise<void>(() => {}) : undefined
        },
      },
    })
    await navigator.navigate("/")
    updates.length = 0
    jest.useFakeTimers()
    void navigator.navigate("/dash/b").catch(() => {})
    await advance(100)
    expect(updates).toEqual([["dash", "dash-b"]])
    const done = navigator.navigate("/dash/c").catch(() => {})
    await advance(PENDING_MS)
    expect(updates.at(-1)).toEqual(["dash", "dash-c:pending"])
    await advance(1500)
    await done
    expect(updates.at(-1)).toEqual(["dash", "dash-c"])
  })

  test("nothing shows when the first page not on screen has no pending component", async () => {
    const { updates, navigator } = await pendingSetup()
    const done = navigator.navigate("/").then(() => navigator.navigate("/dash/slow"))
    await advance(4000)
    await done
    expect(updates.map((update) => update.ids)).toEqual([["index"], ["dash", "dash-slow"]])
  })

  describe("the pending state", () => {
    const here = () => new URL(location.href).pathname
    const real = (updates: Array<{ ids: string[] }>, id: string) => updates.some((update) => update.ids.at(-1) === id)

    test("a 300 ms navigation never sets pending", async () => {
      const { navigator } = await pendingSetup()
      const seen: boolean[] = []
      navigator.subscribe(() => seen.push(navigator.peek().pending))
      const done = navigator.navigate("/dash/t300")
      await advance(2000)
      await done
      expect(seen.length).toBeGreaterThan(0)
      expect(seen).not.toContain(true)
      expect(here()).toBe("/dash/t300")
    })

    test("a 1200 ms navigation with a loaded pending component paints it at 1000 ms and, with no read of pending, commits at 1500 ms", async () => {
      const { updates, navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/t1200")
      await advance(950)
      expect(navigator.peek().pending).toBe(false)
      await advance(100)
      expect(navigator.peek()).toMatchObject({ state: "loading", pending: true })
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-t1200:pending"]])
      await advance(400)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/a")
      expect(real(updates, "dash-t1200")).toBe(false)
      await advance(100)
      await done
      expect(here()).toBe("/dash/t1200")
      expect(real(updates, "dash-t1200")).toBe(true)
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })

    test("a cancelled navigation clears pending at once", async () => {
      const { navigator } = await pendingSetup()
      navigator.beforeEach((to) => to.path !== "/dash/blocked")
      const first = navigator.navigate("/dash/slow").catch(() => {})
      await advance(1100)
      expect(navigator.peek().pending).toBe(true)
      const second = navigator.navigate("/dash/blocked").catch(() => {})
      await advance(50)
      await second
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await advance(3000)
      await first
      expect(navigator.peek().pending).toBe(false)
      expect(here()).toBe("/dash/a")
    })

    test("a navigation that replaces a pending one keeps pending and commits 500 ms after it turned true", async () => {
      const { updates, navigator } = await pendingSetup()
      const first = navigator.navigate("/dash/slow").catch(() => {})
      await advance(1100)
      expect(navigator.peek().pending).toBe(true)
      const second = navigator.navigate("/dash/t300")
      await advance(50)
      expect(navigator.peek()).toMatchObject({ state: "loading", to: "/dash/t300", pending: true })
      await advance(300)
      expect(here()).toBe("/dash/a")
      expect(navigator.peek().pending).toBe(true)
      await advance(100)
      expect(here()).toBe("/dash/t300")
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await advance(2000)
      await Promise.all([first, second])
      expect(updates.map((update) => update.ids)).toEqual([
        ["dash", "dash-slow:pending"],
        ["dash", "dash-t300"],
      ])
    })

    test("a navigation superseded while its commit is held does not commit", async () => {
      const { updates, navigator } = await pendingSetup()
      const first = navigator.navigate("/dash/t1200").catch(() => {})
      await advance(1250)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/a")
      const second = navigator.navigate("/dash/t300")
      await advance(3000)
      await Promise.all([first, second])
      expect(real(updates, "dash-t1200")).toBe(false)
      expect(here()).toBe("/dash/t300")
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })

    test("a meta.pendingMs smaller than the time passed turns pending true as soon as the chunks load", async () => {
      const lazy: LazyRoute = {
        ...page("late", "/late"),
        component: () =>
          new Promise((resolve) => setTimeout(() => resolve({ default: "late", meta: { pendingMs: 300 } }), 600)),
      }
      navigator = makeNavigator({
        root,
        routes: [page("index", "/"), lazy],
        baseURL: "/",
        payload: {},
        adapter: { update: () => {} },
      })
      await navigator.navigate("/")
      jest.useFakeTimers()
      expect(navigator.get().pending).toBe(false)
      const done = navigator.navigate("/late")
      await advance(550)
      expect(navigator.peek().pending).toBe(false)
      await advance(100)
      expect(navigator.peek().pending).toBe(true)
      await advance(1000)
      await done
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })

    test("meta.pendingMinMs overrides the hold", async () => {
      const lazy: LazyRoute = {
        ...page("quick", "/quick"),
        component: async () => ({ default: "quick", meta: { pendingMs: 100, pendingMinMs: 0 } }),
        ...loading(300, {}),
      }
      navigator = makeNavigator({
        root,
        routes: [page("index", "/"), lazy],
        baseURL: "/",
        payload: {},
        adapter: { update: () => {} },
      })
      await navigator.navigate("/")
      jest.useFakeTimers()
      const done = navigator.navigate("/quick")
      await advance(150)
      expect(navigator.get().pending).toBe(true)
      await advance(200)
      await done
      expect(new URL(location.href).pathname).toBe("/quick")
    })

    test("a navigation to a meta.instant page that loads reports its wait and load file, unless it has a pending component, prefetched data or no meta.instant", async () => {
      const waits: NavigationWait[] = []
      setDevWarnings({ slow: (_kind, _name, _where, work) => work(), blocked: (wait) => void waits.push(wait) })
      try {
        const route = (name: string, meta: Record<string, unknown>, extra: Partial<LazyRoute> = {}): LazyRoute => ({
          ...page(name, `/${name}`),
          component: async () => ({ default: name, meta }),
          ...loading(300, {}),
          loadFile: `app/pages/${name}.load.ts`,
          ...extra,
        })
        navigator = makeNavigator({
          root,
          routes: [
            page("index", "/"),
            route("ins", { instant: true }),
            route("insp", { instant: true }, { pending }),
            route("plain", {}),
            route("pre", { instant: true }),
          ],
          baseURL: "/",
          payload: {},
          adapter: { update: () => {} },
        })
        await navigator.navigate("/")
        jest.useFakeTimers()
        for (const path of ["/ins", "/insp", "/plain"]) {
          const done = navigator.navigate(path)
          await advance(1600)
          await done
        }
        expect(waits.map((wait) => [wait.path, wait.file, typeof wait.ms])).toEqual([
          ["/ins", "app/pages/ins.load.ts", "number"],
        ])
        waits.length = 0
        const prefetched = navigator.prefetch("/pre")
        await advance(400)
        await prefetched
        const done = navigator.navigate("/pre")
        await advance(400)
        await done
        expect(waits).toEqual([])
      } finally {
        setDevWarnings(undefined)
      }
    })

    test("a blocker's dialog does not count towards pendingMs: cancelling leaves pending false", async () => {
      const { updates, navigator } = await pendingSetup()
      navigator.block(({ to }) =>
        to?.path === "/dash/blocked" ? new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 1500)) : false,
      )
      const seen: NavigationState[] = []
      navigator.subscribe(() => seen.push(navigator.peek()))
      const asked = navigator.navigate("/dash/blocked").catch(() => {})
      await advance(1400)
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await advance(200)
      await asked
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      const next = navigator.navigate("/dash/t300")
      await advance(2000)
      await next
      expect(seen.every((entry) => !entry.pending)).toBe(true)
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-t300"]])
    })

    test("a confirmed blocker starts the threshold from the moment the navigation goes on", async () => {
      const { updates, navigator } = await pendingSetup()
      navigator.block(({ to }) =>
        to?.path === "/dash/slow" ? new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1500)) : false,
      )
      const done = navigator.navigate("/dash/slow")
      await advance(1400)
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      expect(updates).toEqual([])
      await advance(100 + 950)
      expect(navigator.peek()).toMatchObject({ state: "loading", pending: false })
      expect(updates).toEqual([])
      await advance(100)
      expect(navigator.peek()).toMatchObject({ state: "loading", pending: true })
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-slow:pending"]])
      await advance(2500)
      await done
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })

    test("app.navigation sets both thresholds", async () => {
      const { navigator } = await pendingSetup({ navigation: { pendingMs: 200, pendingMinMs: 400 } })
      const done = navigator.navigate("/dash/t300")
      await advance(150)
      expect(navigator.peek().pending).toBe(false)
      await advance(100)
      expect(navigator.peek().pending).toBe(true)
      await advance(300)
      expect(here()).toBe("/dash/a")
      await advance(100)
      await done
      expect(here()).toBe("/dash/t300")
    })

    test("with no pending component and no read of pending, a 1200 ms navigation commits when its loader ends", async () => {
      const { updates, navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/n1200")
      await advance(1100)
      expect(navigator.peek()).toMatchObject({ state: "loading", pending: true })
      expect(here()).toBe("/dash/a")
      await advance(150)
      expect(here()).toBe("/dash/n1200")
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await done
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-n1200"]])
    })

    test("after one read of get().pending, a 1200 ms navigation commits at 1500 ms", async () => {
      const { navigator } = await pendingSetup()
      expect(navigator.get().pending).toBe(false)
      const done = navigator.navigate("/dash/n1200")
      await advance(1250)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/a")
      await advance(200)
      expect(here()).toBe("/dash/a")
      await advance(100)
      await done
      expect(here()).toBe("/dash/n1200")
    })

    test("a read of pending after it turned true holds the commit from the turn", async () => {
      const { navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/n1200")
      await advance(1100)
      expect(navigator.get().pending).toBe(true)
      await advance(350)
      expect(here()).toBe("/dash/a")
      await advance(100)
      await done
      expect(here()).toBe("/dash/n1200")
    })

    test("a pending component whose chunk still loads at the commit paints nothing and holds nothing", async () => {
      const { updates, navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/late")
      await advance(1150)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/a")
      expect(updates).toEqual([])
      await advance(100)
      expect(here()).toBe("/dash/late")
      await done
      await advance(500)
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-late"]])
    })

    test("a pending chunk that resolves 10 ms after the loader ended paints nothing over the committed page", async () => {
      const { updates, navigator } = await pendingSetup()
      const done = navigator.navigate("/dash/race")
      for (let passed = 0; passed < 1000; passed += 10) await advance(10)
      expect(navigator.peek().pending).toBe(true)
      for (let passed = 0; passed < 100; passed += 10) await advance(10)
      await done
      expect(here()).toBe("/dash/race")
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-race"]])
    })

    test("meta.pendingMinMs 0 never holds and 800 holds until 800 ms after the turn, once pending was read", async () => {
      const { navigator } = await pendingSetup()
      expect(navigator.get().pending).toBe(false)
      const quick = navigator.navigate("/dash/m0")
      await advance(1150)
      expect(here()).toBe("/dash/a")
      await advance(100)
      await quick
      expect(here()).toBe("/dash/m0")
      const held = navigator.navigate("/dash/m800")
      await advance(1750)
      expect(navigator.peek().pending).toBe(true)
      expect(here()).toBe("/dash/m0")
      await advance(100)
      await held
      expect(here()).toBe("/dash/m800")
    })

    test("get() is one frozen object per state whose pending is an own enumerable accessor; peek() is the plain state", async () => {
      const { navigator } = await pendingSetup()
      const idle = navigator.get()
      expect(navigator.get()).toBe(idle)
      expect(Object.isFrozen(idle)).toBe(true)
      expect(typeof Object.getOwnPropertyDescriptor(idle, "pending")?.get).toBe("function")
      expect(Object.getOwnPropertyDescriptor(idle, "pending")?.enumerable).toBe(true)
      const done = navigator.navigate("/dash/n1200")
      await advance(50)
      const loading = navigator.get()
      expect(loading).not.toBe(idle)
      expect(navigator.get()).toBe(loading)
      expect(navigator.peek()).not.toBe(loading)
      expect(navigator.peek()).toEqual(loading)
      expect(Object.getOwnPropertyDescriptor(navigator.peek(), "pending")?.value).toBe(false)
      await advance(1000)
      const turned = navigator.get()
      expect(turned).not.toBe(loading)
      expect(turned.pending).toBe(true)
      expect(loading.pending).toBe(false)
      expect(turned).toMatchObject({ state: "loading", to: "/dash/n1200" })
      await advance(600)
      await done
    })

    test("a navigation that replaces a pending one, with nothing shown, commits when its loaders end", async () => {
      const { updates, navigator } = await pendingSetup()
      const first = navigator.navigate("/dash/n1200").catch(() => {})
      await advance(1100)
      expect(navigator.peek().pending).toBe(true)
      const second = navigator.navigate("/dash/n300")
      await advance(50)
      expect(navigator.peek()).toMatchObject({ state: "loading", to: "/dash/n300", pending: true })
      await advance(300)
      expect(here()).toBe("/dash/n300")
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
      await advance(2000)
      await Promise.all([first, second])
      expect(updates.map((update) => update.ids)).toEqual([["dash", "dash-n300"]])
    })

    test("a back or forward navigation is held only while the pending state is shown", async () => {
      const { updates, navigator } = await pendingSetup()
      pop("/dash/n1200", { hamurKey: "z", hamurIndex: 5 })
      await advance(1150)
      expect(navigator.peek().pending).toBe(true)
      expect(real(updates, "dash-n1200")).toBe(false)
      await advance(100)
      expect(real(updates, "dash-n1200")).toBe(true)
      expect(navigator.get().pending).toBe(false)
      pop("/dash/r1200", { hamurKey: "y", hamurIndex: 6 })
      await advance(1250)
      expect(navigator.peek().pending).toBe(true)
      expect(real(updates, "dash-r1200")).toBe(false)
      await advance(300)
      expect(real(updates, "dash-r1200")).toBe(true)
      expect(navigator.peek()).toEqual({ state: "idle", pending: false })
    })
  })
})

describe("intercepting routes and route masks", () => {
  type Outlet = { components: Array<{ id: string }>; route?: ResolvedRoute }
  const settle = () => Bun.sleep(5)
  const pathname = () => new URL(location.href).pathname
  const at = (name: string, path: string, params: ResolvedRoute["params"] = {}): ResolvedRoute => ({
    name,
    path,
    fullPath: path,
    params,
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  })
  const photo = page("photo-id", "/photo/:id")
  /** A client record, as `#hamur/routes` writes one for the browser: `hasLoader` and the shared `x.load.ts`, no server `loader`. */
  const modal: LazyRoute = {
    ...page("feed@modal-photo-id", "/photo/:id"),
    intercept: "..",
    hasLoader: true,
    sharedLoader: async () => ({ load: (context: LoaderContext) => ({ photo: context.params.id }) }),
  }
  const feed: LazyRoute = {
    ...page("feed", "/feed"),
    slots: { modal: { routes: [], default: async () => ({ default: "modal-default" }), intercepts: [modal] } },
  }

  function open(
    path: string,
    route: ResolvedRoute,
    routes: LazyRoute[] = [feed, photo, page("photos", "/photos")],
    features?: NavigatorOptions["features"],
  ) {
    browserReplaceState.call(history, history.state, "", path)
    // A new document: the fake removeEventListener keeps a destroyed navigator's listeners.
    windowListeners.clear()
    documentListeners.clear()
    const updates: Array<{ route: string; outlet?: Outlet; data: Record<string, unknown>; mask?: string }> = []
    navigator = makeNavigator({
      root,
      routes,
      route,
      baseURL: "/",
      payload: { route: route.name, data: {}, state: {}, config: {}, serverRendered: true },
      ...(features ? { features } : {}),
      adapter: {
        update: (ctx) =>
          void updates.push({
            route: ctx.route.name,
            outlet: ctx.tree.components.find((entry) => entry.id === "feed")?.outlets?.modal as Outlet | undefined,
            data: { ...(ctx.payload.data as Record<string, unknown>) },
            mask: routeStateOf(ctx).mask,
          }),
      },
    })
    return { updates, navigator }
  }

  test("from /feed, /photo/1 keeps feed and renders the intercepting page in its slot; back restores /feed, forward the slot", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"))
    const feedEntry = history.state
    await navigator.navigate("/photo/1")
    expect(pathname()).toBe("/photo/1")
    expect(navigator.currentRoute.name).toBe("feed")
    const shown = updates.at(-1)!
    expect(shown.route).toBe("feed")
    expect(shown.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal-photo-id"])
    expect(shown.outlet!.route).toMatchObject({ name: "feed@modal-photo-id", path: "/photo/1", params: { id: "1" } })
    expect(shown.data["feed@modal-photo-id"]).toEqual({ photo: "1" })
    const photoEntry = history.state as { hamurKey: string; hamurBackground?: string }
    expect(photoEntry.hamurBackground).toBe("/feed")

    pop("/feed", feedEntry)
    await settle()
    expect(pathname()).toBe("/feed")
    expect(updates.at(-1)!.route).toBe("feed")
    expect(updates.at(-1)!.outlet).toEqual({
      components: [{ id: "feed@modal:default", component: "modal-default" }],
    } as never)

    pop("/photo/1", photoEntry)
    await settle()
    expect(updates.at(-1)!.route).toBe("feed")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal-photo-id"])
    expect((history.state as { hamurKey: string }).hamurKey).toBe(photoEntry.hamurKey)
  })

  test("without the intercepts feature, /photo/1 from /feed renders the photo page itself", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"), undefined, { intercepts: undefined })
    await navigator.navigate("/photo/1")
    expect(pathname()).toBe("/photo/1")
    expect(navigator.currentRoute.name).toBe("photo-id")
    expect(updates.at(-1)!.route).toBe("photo-id")
    expect((history.state as { hamurBackground?: string }).hamurBackground).toBeUndefined()
  })

  test("a navigation that is not intercepted clears the slot", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"))
    await navigator.navigate("/photo/1")
    await navigator.navigate("/feed?tab=2")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal:default"])
    expect(updates.at(-1)!.data["feed@modal-photo-id"]).toBeUndefined()
  })

  test("a hash link to the page kept is no hash-only navigation while the slot shows an intercepting route: it clears the slot", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"))
    await navigator.navigate("/photo/1")
    await navigator.navigate("/feed#comments")
    expect(new URL(location.href).hash).toBe("#comments")
    expect(pathname()).toBe("/feed")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal:default"])
  })

  test("back to a pushState entry of the page kept clears the slot", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"))
    navigator.pushState("/feed?tab=2", { tab: 2 })
    await settle()
    const shallowEntry = history.state
    await navigator.navigate("/photo/1")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal-photo-id"])
    pop("/feed?tab=2", shallowEntry)
    await settle()
    expect(updates.at(-1)!.route).toBe("feed")
    expect(updates.at(-1)!.outlet!.components.map((entry) => entry.id)).toEqual(["feed@modal:default"])
  })

  test("a reload of /photo/1 resolves /photo/1 alone, and history no longer brings the slot back", async () => {
    const first = open("/feed", at("feed", "/feed"))
    const feedEntry = history.state
    await first.navigator.navigate("/photo/1")
    first.navigator.destroy()
    const { updates } = open("/photo/1", at("photo-id", "/photo/1", { id: "1" }))
    const reloaded = history.state as { hamurBackground?: string }
    expect(reloaded.hamurBackground).toBeUndefined()
    expect(navigator!.currentRoute.name).toBe("photo-id")
    pop("/feed", feedEntry)
    await settle()
    expect(updates.at(-1)!.route).toBe("feed")
    pop("/photo/1", reloaded)
    await settle()
    expect(updates.at(-1)!.route).toBe("photo-id")
    expect(updates.at(-1)!.outlet).toBeUndefined()
  })

  test("navigate(to, { mask }) renders to under the mask's URL; back and forward restore it; useRoute().mask is the address bar", async () => {
    const { updates, navigator } = open("/feed", at("feed", "/feed"), [
      page("feed", "/feed"),
      photo,
      page("photos", "/photos"),
    ])
    const feedEntry = history.state
    await navigator.navigate("/photo/1", { mask: "/photos" })
    expect(pathname()).toBe("/photos")
    expect(updates.at(-1)).toMatchObject({ route: "photo-id", mask: "/photos" })
    expect(navigator.currentRoute).toMatchObject({ name: "photo-id", params: { id: "1" }, mask: "/photos" })
    const masked = history.state as { hamurMask?: unknown }
    expect(masked.hamurMask).toEqual({ to: "http://localhost/photo/1", unmaskOnReload: true })
    pop("/feed", feedEntry)
    await settle()
    expect(updates.at(-1)).toMatchObject({ route: "feed", mask: undefined })
    pop("/photos", masked)
    await settle()
    expect(pathname()).toBe("/photos")
    expect(updates.at(-1)).toMatchObject({ route: "photo-id", mask: "/photos" })
  })

  test("a reload of a masked entry keeps the mask's own page, unless unmaskOnReload: false", async () => {
    const routes = [page("feed", "/feed"), photo, page("photos", "/photos")]
    const first = open("/feed", at("feed", "/feed"), routes)
    await first.navigator.navigate("/photo/1", { mask: "/photos" })
    first.navigator.destroy()
    const kept = open("/photos", at("photos", "/photos"), routes)
    navigatorReady(kept.navigator)
    await settle()
    expect((history.state as { hamurMask?: unknown }).hamurMask).toBeUndefined()
    expect(kept.updates).toEqual([])
    expect(kept.navigator.currentRoute.mask).toBeUndefined()
    kept.navigator.destroy()

    const again = open("/feed", at("feed", "/feed"), routes)
    await again.navigator.navigate("/photo/1", { mask: "/photos", unmaskOnReload: false })
    again.navigator.destroy()
    const unmasked = open("/photos", at("photos", "/photos"), routes)
    navigatorReady(unmasked.navigator)
    await settle()
    expect(pathname()).toBe("/photos")
    expect(unmasked.updates.at(-1)).toMatchObject({ route: "photo-id", mask: "/photos" })
    expect((history.state as { hamurMask?: unknown }).hamurMask).toEqual({
      to: "http://localhost/photo/1",
      unmaskOnReload: false,
    })
  })

  test("a click on a link with data-hamur-mask navigates with the mask, unmaskOnReload false from data-hamur-unmask; an external mask is dropped", async () => {
    const routes = [page("feed", "/feed"), photo, page("photos", "/photos")]
    const { navigator } = open("/feed", at("feed", "/feed"), routes)
    const link = (mask: string, attributes: Record<string, string> = {}) => ({
      getAttribute: (name: string) =>
        name === "href" ? "/photo/1" : name === "data-hamur-mask" ? mask : (attributes[name] ?? null),
      hasAttribute: () => false,
    })
    const click = async (target: unknown, goesTo: string) => {
      Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
      for (const fn of documentListeners.get("click") ?? [])
        fn({ target: { closest: () => target }, button: 0, defaultPrevented: false, preventDefault() {} } as never)
      await until(() => pathname() === goesTo && navigator.get().state === "idle")
    }
    try {
      await click(link("/photos"), "/photos")
      expect(pathname()).toBe("/photos")
      expect((history.state as { hamurMask?: unknown }).hamurMask).toEqual({
        to: "http://localhost/photo/1",
        unmaskOnReload: true,
      })
      await navigator.navigate("/feed")
      await click(link("/photos", { "data-hamur-unmask": "false" }), "/photos")
      expect((history.state as { hamurMask?: unknown }).hamurMask).toEqual({
        to: "http://localhost/photo/1",
        unmaskOnReload: false,
      })
      await navigator.navigate("/feed")
      await click(link("https://other.site/x"), "/photo/1")
      expect(pathname()).toBe("/photo/1")
    } finally {
      delete (globalThis as Record<string, unknown>).HTMLAnchorElement
    }
  })

  test('navigate(to, { relative: "route" }) resolves against the filled pattern of the route on screen; without it the URL decides', async () => {
    const routes = [page("user", "/users/:id"), page("users", "/users"), page("user-edit", "/users/:id/edit")]
    const user = { ...at("user", "/users/5/", { id: "5" }), matched: [{ name: "user", path: "/users/:id", meta: {} }] }
    const { navigator } = open("/users/5/", user, routes)
    await navigator.navigate("..", { relative: "route" })
    expect(pathname()).toBe("/users")
    await navigator.navigate("/users/5/")
    await navigator.navigate("./edit", { relative: "route" })
    expect(pathname()).toBe("/users/5/edit")
  })

  test("useRouter().navigate puts mask under app.baseURL as it does to", async () => {
    const calls: unknown[] = []
    const api = createRouterApi({
      navigator: { navigate: async (...args: unknown[]) => void calls.push(args) } as never,
      baseURL: "/base/",
    })
    await api.navigate("/photo/1", { mask: "/photos" })
    expect(calls).toEqual([["/base/photo/1", { mask: "/base/photos" }]])
  })
})

test("scrollBehavior is called with (to, from, saved) on every navigation, and its answer, awaited when a promise, is the scroll", async () => {
  const calls: Array<[string, string, unknown]> = []
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update() {} },
    scrollBehavior(to, from, saved) {
      calls.push([to.fullPath, from.fullPath, saved])
      if (saved) return { type: "position", ...saved }
      if (to.fullPath === "/login") return Promise.resolve({ type: "position", x: 0, y: 40 })
      return { type: "none" }
    },
  })
  await navigator.navigate("/plain")
  const plainEntry = entry()
  await userScroll(300)
  await navigator.navigate("/login")
  await navigator.navigate("/login#part")
  pop("/plain", plainEntry)
  await until(() => scrolled.length === 2 && navigator!.get().state === "idle")
  expect(calls).toEqual([
    ["/plain", "/", undefined],
    ["/login", "/plain", undefined],
    ["/login#part", "/login", undefined],
    ["/plain", "/login#part", { x: 0, y: 300 }],
  ])
  expect(scrolled).toEqual([
    [0, 40],
    [0, 300],
  ])
})

describe("meta.scrollToTop, scrollKey and scroll containers", () => {
  const withMeta = (name: string, path: string, meta: Record<string, unknown>): LazyRoute => ({
    ...page(name, path),
    component: async () => ({ default: name, meta }),
  })
  const open = (list: LazyRoute[], options: Partial<NavigatorOptions> = {}) =>
    (navigator = makeNavigator({
      root,
      routes: list,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update() {} },
      ...options,
    }))
  const sameRecord = (
    to: { params: Record<string, string | string[]> },
    from: { params: Record<string, string | string[]> },
  ) => to.params.id !== from.params.id

  test("a navigation into a page with scrollToTop: false keeps the position, and a function decides by (to, from)", async () => {
    const navigator = open([
      page("index", "/"),
      withMeta("keep", "/keep", { scrollToTop: false }),
      withMeta("a", "/p/:id/a", { scrollToTop: sameRecord }),
      withMeta("b", "/p/:id/b", { scrollToTop: sameRecord }),
    ])
    await navigator.navigate("/keep")
    expect(scrolled).toEqual([])
    await navigator.navigate("/p/1/a")
    expect(scrolled).toEqual([[0, 0]])
    await navigator.navigate("/p/1/b")
    expect(scrolled).toEqual([[0, 0]])
    await navigator.navigate("/p/2/b")
    expect(scrolled).toEqual([
      [0, 0],
      [0, 0],
    ])
  })

  test("a scrollToTop that throws does not break the navigation: it scrolls to the top", async () => {
    const boom = () => {
      throw new Error("boom")
    }
    const navigator = open([page("index", "/"), withMeta("boom", "/boom", { scrollToTop: boom })])
    await navigator.navigate("/boom")
    expect(navigator.currentRoute.name).toBe("boom")
    expect(scrolled).toEqual([[0, 0]])
  })

  for (const scrollKey of ["entry", "path"] as const) {
    test(`scrollKey ${scrollKey}: a push to a page scrolled before ${scrollKey === "path" ? "restores its position" : "goes to the top"}, and a #hash target never restores`, async () => {
      const navigator = open(routes, { navigation: { scrollKey } })
      await navigator.navigate("/plain")
      await userScroll(300)
      await navigator.navigate("/login")
      ;(globalThis as { scrollY: number }).scrollY = 50
      scrolled = []
      await navigator.navigate("/plain")
      expect(scrolled).toEqual(scrollKey === "path" ? [[0, 300]] : [[0, 0]])
      scrolled = []
      await navigator.navigate("/login#part")
      expect(scrolled).toEqual([[0, 0]])
    })
  }

  test("containers are saved with the entry and restored on back, and written into the history state on beforeunload", async () => {
    const nav = { getAttribute: () => "nav", scrollTop: 0, scrollLeft: 0 }
    ;(document as unknown as { querySelectorAll: unknown }).querySelectorAll = () => [nav]
    const navigator = open(routes)
    await navigator.navigate("/plain")
    const plain = entry()
    nav.scrollTop = 400
    await navigator.navigate("/login")
    nav.scrollTop = 0
    pop("/plain", plain)
    await until(() => nav.scrollTop === 400 && navigator.get().state === "idle")
    expect(nav.scrollTop).toBe(400)
    nav.scrollTop = 123
    for (const fn of windowListeners.get("beforeunload") ?? []) fn({} as never)
    expect({ ...(history.state as { hamurScroll: { containers: object } }).hamurScroll.containers }).toEqual({
      nav: { x: 0, y: 123 },
    })
  })

  test("a reload restores the containers once the app is mounted, and a container that is gone is skipped", async () => {
    const nav = { getAttribute: () => "nav", scrollTop: 0, scrollLeft: 0 }
    ;(document as unknown as { querySelectorAll: unknown }).querySelectorAll = () => [nav]
    open(routes)
    nav.scrollTop = 250
    for (const fn of windowListeners.get("beforeunload") ?? []) fn({} as never)
    navigator!.destroy()
    nav.scrollTop = 0
    const original = performance.getEntriesByType
    performance.getEntriesByType = ((name: string) =>
      name === "navigation" ? [{ type: "reload" }] : []) as unknown as typeof performance.getEntriesByType
    try {
      const app = testApp()
      navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app, adapter: { update() {} } })
      expect(nav.scrollTop).toBe(0)
      ;(document as unknown as { querySelectorAll: unknown }).querySelectorAll = () => []
      await app.hooks!.callHook("app:mounted", app as never)
      expect(nav.scrollTop).toBe(0)
      ;(document as unknown as { querySelectorAll: unknown }).querySelectorAll = () => [nav]
      navigator.destroy()
      const again = testApp()
      navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app: again, adapter: { update() {} } })
      await again.hooks!.callHook("app:mounted", again as never)
      expect(nav.scrollTop).toBe(250)
    } finally {
      performance.getEntriesByType = original
    }
  })
})

test("under the hash history of a file:// page, navigate stays in the hash and an external target leaves the document", async () => {
  let href = "file:///site/index.html#/"
  let entryState: unknown = null
  const write = (state: unknown, _title: string, to?: string) => {
    entryState = state
    if (to) href = new URL(to, href).href
  }
  Object.assign(globalThis, {
    history: {
      length: 1,
      scrollRestoration: "auto",
      get state() {
        return entryState
      },
      pushState: write,
      replaceState: write,
      go: (delta: number) => void goes.push(delta),
    },
    location: {
      get href() {
        return href
      },
      get hash() {
        return new URL(href).hash
      },
      origin: "null",
      assign: (to: string) => assigned.push(to),
      reload: () => assigned.push("reload"),
      replace: (to: string) => assigned.push(`replace ${to}`),
    },
  })
  const paths: string[] = []
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/site/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void paths.push(ctx.url.pathname) },
    history: hashHistory("/site/"),
  })
  await navigator.navigate("/site/plain")
  expect(href).toBe("file:///site/index.html#/plain")
  await navigator.replace("/site/login")
  expect(href).toBe("file:///site/index.html#/login")
  await navigator.navigate("https://other.example/x", { external: true })
  await navigator.replace("https://other.example/y", { external: true })
  expect(assigned).toEqual(["https://other.example/x", "replace https://other.example/y"])
  expect(goes).toEqual([])
  expect(paths).toEqual(["/site/plain", "/site/login"])
})

describe("rewrites in the navigator", () => {
  type Shown = { route: string; path: string; mask?: string; error?: unknown }
  const rewriting = (to: string, status?: number) => () => rewrite(to, status === undefined ? {} : { status })
  const guarded = (name: string, path: string, middleware: () => unknown) => ({
    ...page(name, path),
    component: async () => ({ default: name, meta: { middleware: [middleware] } }),
  })

  function open(routes: LazyRoute[], options: Partial<NavigatorOptions> = {}) {
    const shown: Shown[] = []
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: {
        update: (ctx) =>
          void shown.push({
            route: ctx.route.name,
            path: ctx.route.path,
            mask: routeStateOf(ctx).mask,
            error: ctx.payload.error,
          }),
      },
      ...options,
    })
    return { shown, navigator }
  }

  test("a rewrite rule of the client path list renders its target under the URL asked for, without hamurMask; useRoute().mask is the URL", async () => {
    const { shown, navigator } = open([page("index", "/"), page("new-x", "/new/:x")], {
      paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/old/**", "/new/**"]] },
    })
    await navigator.navigate("/old/a?x=1")
    expect(location.href).toBe("http://localhost/old/a?x=1")
    expect(shown.at(-1)).toMatchObject({ route: "new-x", path: "/new/a", mask: "/old/a?x=1" })
    expect(navigator.currentRoute).toMatchObject({
      name: "new-x",
      path: "/new/a",
      params: { x: "a" },
      mask: "/old/a?x=1",
    })
    expect(history.state).not.toHaveProperty("hamurMask")
    expect(assigned).toEqual([])
    await navigator.navigate("/")
    expect(navigator.currentRoute).toMatchObject({ name: "index", mask: undefined })
  })

  test("a rewrite rule whose target the list does not carry is a full load", async () => {
    const { navigator } = open([page("index", "/"), page("beta", "/beta")], {
      paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/beta", null]] },
    })
    await navigator.navigate("/beta")
    expect(assigned).toEqual(["http://localhost/beta"])
  })

  test("route middleware returns rewrite(): the target's middleware and page run under the URL asked for; the status is ignored", async () => {
    const { shown, navigator } = open([
      page("index", "/"),
      page("login", "/login"),
      guarded("admin", "/admin", rewriting("/login", 401)),
    ])
    await navigator.navigate("/admin")
    expect(location.href).toBe("http://localhost/admin")
    expect(shown.at(-1)).toMatchObject({ route: "login", path: "/login", mask: "/admin" })
    expect(navigator.currentRoute.mask).toBe("/admin")
  })

  test("a load returns rewrite() and the navigator renders the target", async () => {
    const legacy: LazyRoute = {
      ...page("legacy", "/legacy", true),
      sharedLoader: async () => ({ load: () => rewrite("/login") }),
    }
    const { shown, navigator } = open([page("index", "/"), page("login", "/login"), legacy])
    await navigator.navigate("/legacy")
    expect(location.href).toBe("http://localhost/legacy")
    expect(shown.at(-1)).toMatchObject({ route: "login", mask: "/legacy" })
  })

  test("a rewrite back to a path of the navigation is the error Rewrite loop, 500, naming each app path", async () => {
    const original = console.error
    console.error = () => {}
    try {
      const { shown, navigator } = open(
        [page("index", "/"), guarded("a", "/a", rewriting("/b")), guarded("b", "/b", rewriting("/a"))],
        { errorPage: "E" },
      )
      await navigator.navigate("/a")
      expect(shown.at(-1)).toMatchObject({
        route: "error",
        error: { status: 500, message: "Rewrite loop: /a → /b → /a" },
      })
    } finally {
      console.error = original
    }
  })

  test("a rule rest with an empty segment never fills //host: the navigator loads the document asked for, which the server answers 400", async () => {
    const { navigator } = open([page("index", "/"), page("new-x", "/new/:x")], {
      paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/en/**", "/**"]] },
    })
    await navigator.navigate("/en//evil.com/x")
    expect(assigned).toEqual(["http://localhost/en//evil.com/x"])
  })

  test("a redirect after a rewrite leaves the mask: the address bar shows the redirect's target", async () => {
    const { shown, navigator } = open(
      [page("index", "/"), page("login", "/login"), guarded("admin", "/admin", () => redirect("/login"))],
      { paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/dash", "/admin"]] } },
    )
    await navigator.navigate("/dash")
    expect(location.href).toBe("http://localhost/login")
    expect(shown.at(-1)).toMatchObject({ route: "login", path: "/login", mask: undefined })
    expect(navigator.currentRoute.mask).toBeUndefined()
  })

  test("a document the server rewrote starts on payload.rewrite with useRoute().mask the location", async () => {
    browserReplaceState.call(history, null, "", "/old/a")
    const at: ResolvedRoute = {
      name: "new-x",
      path: "/new/a",
      fullPath: "/new/a",
      params: { x: "a" },
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    }
    const { navigator } = open([page("index", "/"), page("new-x", "/new/:x")], {
      route: at,
      payload: { route: "new-x", data: {}, state: {}, config: {}, serverRendered: true, rewrite: "/new/a" },
    })
    expect(navigator.currentRoute).toMatchObject({ name: "new-x", path: "/new/a", mask: "/old/a" })
  })
})

describe("the reroute file in the navigator", () => {
  type Shown = { route: string; path: string; mask?: string }

  const index: ResolvedRoute = {
    name: "index",
    path: "/",
    fullPath: "/",
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  }

  function open(routes: LazyRoute[], reroute: Reroute | undefined) {
    const shown: Shown[] = []
    setReroute(reroute)
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      route: index,
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: {
        update: (ctx) => void shown.push({ route: ctx.route.name, path: ctx.route.path, mask: routeStateOf(ctx).mask }),
      },
    })
    return { shown, navigator }
  }

  afterEach(() => setReroute(undefined))

  test("input maps the URL before matching: the target renders under the URL asked for, with the query, without hamurMask or a document load", async () => {
    const { shown, navigator } = open([page("index", "/"), page("about", "/about")], {
      input: (url) => (url.pathname === "/de/ueber-uns" ? "/about" : undefined),
    })
    await navigator.navigate("/de/ueber-uns?x=1")
    expect(location.href).toBe("http://localhost/de/ueber-uns?x=1")
    expect(shown.at(-1)).toMatchObject({ route: "about", path: "/about", mask: "/de/ueber-uns?x=1" })
    expect(history.state).not.toHaveProperty("hamurMask")
    expect(assigned).toEqual([])
    await navigator.navigate("/")
    expect(navigator.currentRoute).toMatchObject({ name: "index", mask: undefined })
  })

  test("an async input runs once per path and query; a failed one is asked again", async () => {
    let calls = 0
    let fail = true
    const { shown, navigator } = open([page("index", "/"), page("about", "/about")], {
      input: async (url) => {
        calls++
        if (url.pathname === "/flaky" && fail) throw new Error("flaky")
        return url.pathname === "/de" || url.pathname === "/flaky" ? "/about" : undefined
      },
    })
    const original = console.error
    console.error = () => {}
    try {
      await navigator.navigate("/de")
      await navigator.navigate("/")
      await navigator.navigate("/de")
      expect(calls).toBe(2)
      expect(shown.filter((entry) => entry.route === "about")).toHaveLength(2)
      await navigator.navigate("/flaky")
      expect(location.href).toBe("http://localhost/de")
      fail = false
      await navigator.navigate("/flaky")
      expect(shown.at(-1)).toMatchObject({ route: "about", mask: "/flaky" })
    } finally {
      console.error = original
    }
  })

  test("a throw from input cancels the navigation like abortNavigation(): the page and the address bar stay and no document loads", async () => {
    const { shown, navigator } = open([page("index", "/"), page("about", "/about")], {
      input: (url) => {
        if (url.pathname === "/boom") throw new Error("input refused")
      },
    })
    const original = console.error
    const logged: unknown[] = []
    console.error = (...args: unknown[]) => void logged.push(args)
    try {
      await navigator.navigate("/boom")
    } finally {
      console.error = original
    }
    expect(location.href).toBe("http://localhost/")
    expect(navigator.currentRoute.name).toBe("index")
    expect(shown.map((entry) => entry.route)).not.toContain("about")
    expect(assigned).toEqual([])
    expect(logged).not.toEqual([])
  })

  test("navigate writes output first, then input maps it back: navigate(/tenants/acme/a) shows /a and renders the tenant page", async () => {
    const { shown, navigator } = open([page("index", "/"), page("tenant-a", "/tenants/:tenant/a")], {
      input: (url) => (url.pathname === "/a" ? "/tenants/acme/a" : undefined),
      output: (url) => {
        const match = /^\/tenants\/[^/]+(\/.*)$/.exec(url.pathname)
        if (match) return match[1] + url.search
      },
    })
    await navigator.navigate("/tenants/acme/a?x=1")
    expect(location.href).toBe("http://localhost/a?x=1")
    expect(shown.at(-1)).toMatchObject({ route: "tenant-a", path: "/tenants/acme/a", mask: "/a?x=1" })
  })
})

test("a navigation to a value a dynamicParams = false route does not list shows the 404 without a document load, and a listed value navigates", async () => {
  const original = console.error
  const realFetch = globalThis.fetch
  const asked: string[] = []
  console.error = () => {}
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    return Response.json({ names: ["slug"], sets: [["a"]] })
  }) as unknown as typeof fetch
  try {
    const updates: string[] = []
    const app = testApp()
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), { ...page("blog-slug", "/blog/:slug"), fixedParams: true }],
      errorPage: "E",
      baseURL: "/",
      payload: {},
      app,
      fixedParams: createFixedSource("/", "/_hamur/", "b1"),
      adapter: { update: (ctx) => void updates.push(ctx.route.name) },
    })
    await navigator.navigate("/blog/c")
    expect(updates).toEqual(["error"])
    expect(app.error!.get()).toMatchObject({ status: 404, message: "Page Not Found: /blog/c" })
    expect(assigned).toEqual([])
    await navigator.navigate("/blog/a")
    expect(updates).toEqual(["error", "blog-slug"])
    expect(app.error!.get()).toBeUndefined()
    expect(asked).toEqual(["/_hamur/params/b1/blog-slug.json"])
  } finally {
    globalThis.fetch = realFetch
    console.error = original
  }
})

describe("page transitions", () => {
  const extras = new Map<string, PropertyDescriptor | undefined>()
  const stubGlobal = (name: string, value: unknown) => {
    if (!extras.has(name)) extras.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  }
  afterEach(() => {
    for (const [name, descriptor] of extras) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete g[name]
    }
    extras.clear()
  })

  const until = async (test: () => boolean) => {
    for (let tries = 0; tries < 500 && !test(); tries++) await Bun.sleep(1)
    expect(test()).toBe(true)
  }

  const plainRoute = (meta?: ResolvedRoute["meta"]): LazyRoute => ({
    ...page("plain", "/plain"),
    component: async () => ({ default: "plain", ...(meta ? { meta } : {}) }),
  })

  function transitionSetup(options: Partial<NavigatorOptions> = {}, target: LazyRoute = plainRoute()) {
    const fakeRoot = new FakeEl("root")
    const first = new FakeEl()
    fakeRoot.appendChild(first)
    let records: unknown[] = []
    let current = first
    const news: FakeEl[] = []
    const callbacks: Array<() => void> = []
    stubGlobal(
      "MutationObserver",
      class {
        constructor(fn: () => void) {
          callbacks.push(fn)
        }
        observe() {}
        disconnect() {}
        takeRecords() {
          return records.splice(0)
        }
      },
    )
    stubGlobal("getComputedStyle", () => ({}))
    const app = testApp()
    const finished: string[] = []
    app.hooks!.hook("page:transition:finish", (route) => void finished.push(route.name))
    navigator = makeNavigator({
      root: fakeRoot as unknown as Element,
      routes: [page("index", "/"), target],
      baseURL: "/",
      payload: {},
      app,
      pageTransition: { name: "page", mode: "out-in", duration: 40 },
      adapter: {
        update() {
          const next = new FakeEl()
          const old = current
          fakeRoot.appendChild(next)
          old.remove()
          records.push(
            { type: "childList", target: fakeRoot, removedNodes: [old], addedNodes: [], nextSibling: null },
            { type: "childList", target: fakeRoot, removedNodes: [], addedNodes: [next], nextSibling: null },
          )
          current = next
          news.push(next)
        },
      },
      ...options,
    })
    return { fakeRoot, first, news, finished, app, callbacks }
  }

  test("the ghost of the old element has page-leave-active after update, and the new element is hidden until it ends", async () => {
    const { fakeRoot, first, news, finished } = transitionSetup()
    const going = navigator!.navigate("/plain")
    await until(() => news.length === 1 && fakeRoot.children.length === 2)
    const [ghost, entering] = fakeRoot.children as [FakeEl, FakeEl]
    expect(entering).toBe(news[0]!)
    expect(ghost).not.toBe(first)
    expect(ghost.attrs.has("data-hamur-ghost")).toBe(true)
    expect(ghost.attrs.has("inert")).toBe(true)
    expect(ghost.attrs.get("aria-hidden")).toBe("true")
    expect(ghost.classes.has("page-leave-active")).toBe(true)
    expect(entering.attrs.has("hidden")).toBe(true)
    expect(entering.classes.size).toBe(0)
    await going
    expect(fakeRoot.children.length).toBe(1)
    expect(fakeRoot.children[0]).toBe(entering)
    expect(entering.attrs.has("hidden")).toBe(false)
    await until(() => finished.length === 1)
    expect(finished).toEqual(["plain"])
  })

  test("meta.pageTransition: false adds no class and leaves no ghost", async () => {
    const { fakeRoot, news, finished } = transitionSetup({}, plainRoute({ pageTransition: false }))
    await navigator!.navigate("/plain")
    expect(fakeRoot.children.length).toBe(1)
    expect(fakeRoot.children[0]).toBe(news[0]!)
    expect(news[0]!.log).toEqual([])
    expect(news[0]!.attrs.has("hidden")).toBe(false)
    expect(finished).toEqual([])
  })

  test("a page transition is off without app.pageTransition, and meta.pageTransition turns it on", async () => {
    const { fakeRoot, news } = transitionSetup({ pageTransition: false })
    await navigator!.navigate("/plain")
    expect(fakeRoot.children.length).toBe(1)
    expect(fakeRoot.children[0]).toBe(news[0]!)
    expect(news[0]!.log).toEqual([])
    navigator!.destroy()
    const second = transitionSetup(
      { pageTransition: false },
      plainRoute({ pageTransition: { name: "slide", duration: 20 } }),
    )
    const going = navigator!.navigate("/plain")
    await until(() => second.fakeRoot.children.length === 2)
    expect(second.news[0]!.classes.has("slide-enter-active")).toBe(true)
    await going
  })

  test("prefers-reduced-motion: reduce skips the transition", async () => {
    stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("prefers-reduced-motion") }))
    const { fakeRoot, news } = transitionSetup()
    await navigator!.navigate("/plain")
    expect(fakeRoot.children.length).toBe(1)
    expect(fakeRoot.children[0]).toBe(news[0]!)
    expect(news[0]!.log).toEqual([])
  })

  test("a newer navigation during a leave cancels the older one and removes its classes and ghosts", async () => {
    const quiet: LazyRoute = {
      ...page("index", "/"),
      component: async () => ({ default: "index", meta: { pageTransition: false } }),
    }
    const { fakeRoot, first, news } = transitionSetup({
      pageTransition: { name: "page", mode: "default", duration: 60000 },
      routes: [quiet, plainRoute()],
    })
    const older = navigator!.navigate("/plain")
    await until(() => fakeRoot.children.length === 2)
    const [ghost, entering] = fakeRoot.children as [FakeEl, FakeEl]
    expect(ghost.classes.has("page-leave-active")).toBe(true)
    expect(entering.classes.has("page-enter-active")).toBe(true)
    const newer = navigator!.navigate("/")
    await until(() => news.length === 2)
    expect(ghost.parentNode).toBeNull()
    expect(ghost.classes.size).toBe(0)
    expect(entering.classes.size).toBe(0)
    await Promise.all([older, newer])
    expect(first.parentNode).toBeNull()
    expect(fakeRoot.children.every((child) => !child.attrs.has("data-hamur-ghost"))).toBe(true)
  })

  const indexRoute = {
    name: "index",
    path: "/",
    fullPath: "/",
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
  } as ResolvedRoute

  test("the first navigation from a resumed page runs the leave transition of the layout its module names", async () => {
    const side: LazyRoute = {
      ...page("index", "/"),
      component: async () => ({ default: "index", meta: { layout: "side" } }),
    }
    const { fakeRoot } = transitionSetup({
      routes: [side, plainRoute()],
      layouts: { default: async () => ({ default: "D" }), side: async () => ({ default: "S" }) },
      route: indexRoute,
      hydrated: true,
      resumed: true,
      pageTransition: false,
      layoutTransition: { name: "layout", mode: "out-in", duration: 40 },
    })
    const going = navigator!.navigate("/plain")
    await until(() => fakeRoot.children.length === 2)
    expect((fakeRoot.children[0] as FakeEl).classes.has("layout-leave-active")).toBe(true)
    await going
  })

  test("appear enters the first mount of a client-rendered page, never a hydrated one", async () => {
    const run = async (hydrated: boolean) => {
      const { first } = transitionSetup({
        route: indexRoute,
        hydrated,
        pageTransition: { name: "page", appear: true, duration: 20 },
      })
      navigatorReady(navigator!)
      await Bun.sleep(2)
      const entered = first.classes.has("page-enter-active")
      navigator!.destroy()
      return entered
    }
    expect(await run(false)).toBe(true)
    expect(await run(true)).toBe(false)
  })

  test("appear waits for a mount that paints after it resolved", async () => {
    const { fakeRoot, first, callbacks, finished } = transitionSetup({
      route: indexRoute,
      pageTransition: { name: "page", appear: true, duration: 20 },
    })
    first.remove()
    navigatorReady(navigator!)
    await Bun.sleep(2)
    expect(first.classes.size).toBe(0)
    fakeRoot.appendChild(first)
    for (const fn of callbacks) fn()
    await until(() => first.classes.has("page-enter-active"))
    await until(() => finished.length === 1)
  })

  test("appear never runs on the error page", async () => {
    const { first } = transitionSetup({
      route: indexRoute,
      error: { status: 404, message: "Not found" } as never,
      pageTransition: { name: "page", appear: true, duration: 20 },
    })
    navigatorReady(navigator!)
    await Bun.sleep(5)
    expect(first.log).toEqual([])
  })

  test("the same page with a new query runs no transition", async () => {
    const { fakeRoot, news } = transitionSetup()
    await navigator!.navigate("/plain")
    await navigator!.navigate("/plain?q=b")
    expect(news).toHaveLength(2)
    expect(news[1]!.log).toEqual([])
    expect(fakeRoot.children.length).toBe(1)
    expect(fakeRoot.children[0]).toBe(news[1]!)
    expect(news[1]!.attrs.has("hidden")).toBe(false)
  })
})

describe("navigation focus", () => {
  const extras = new Map<string, PropertyDescriptor | undefined>()
  const stubGlobal = (name: string, value: unknown) => {
    if (!extras.has(name)) extras.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  }
  afterEach(() => {
    for (const [name, descriptor] of extras) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete g[name]
    }
    extras.clear()
  })

  const doc = () => document as unknown as { activeElement?: unknown; getElementById: (id: string) => unknown }
  const el = (tag: string, attrs: Record<string, string> = {}, ...children: FakeEl[]): FakeEl => {
    const made = new FakeEl(tag)
    for (const [name, value] of Object.entries(attrs)) made.attrs.set(name, value)
    for (const child of children) made.appendChild(child)
    return made
  }
  type Tree = (name: string) => FakeEl[]
  const withHeading: Tree = () => [el("main", {}, el("h1"))]
  const headingOf = (shown: FakeEl[]): FakeEl => shown[0]!.children.find((child) => child.tag === "h1")!
  let observers = 0

  function focusSetup(options: Partial<NavigatorOptions> = {}, tree: Tree = withHeading) {
    const fakeRoot = new FakeEl("root")
    const records: unknown[] = []
    observers = 0
    stubGlobal(
      "MutationObserver",
      class {
        constructor() {
          observers++
        }
        observe() {}
        disconnect() {}
        takeRecords() {
          return records.splice(0)
        }
      },
    )
    const trees: FakeEl[][] = []
    navigator = makeNavigator({
      root: fakeRoot as unknown as Element,
      routes: [page("index", "/"), page("plain", "/plain"), page("other", "/other")],
      baseURL: "/",
      payload: {},
      adapter: {
        update(ctx) {
          const removed = [...fakeRoot.children]
          for (const child of removed) child.remove()
          const added = tree(ctx.route.name)
          for (const child of added) fakeRoot.appendChild(child)
          records.push({
            type: "childList",
            target: fakeRoot,
            removedNodes: removed,
            addedNodes: added,
            nextSibling: null,
          })
          trees.push(added)
        },
      },
      ...options,
    })
    return { fakeRoot, trees, last: () => trees.at(-1)!, navigator: navigator! }
  }

  test("the new h1 has the focus with preventScroll and tabindex -1 until it blurs", async () => {
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    const h1 = headingOf(last())
    expect(doc().activeElement).toBe(h1)
    expect(h1.focusOptions).toEqual([{ preventScroll: true }])
    expect(h1.attrs.get("tabindex")).toBe("-1")
    h1.blur()
    expect(h1.attrs.has("tabindex")).toBe(false)
  })

  test("a tabindex the app set on the h1 stays after the blur", async () => {
    const { navigator, last } = focusSetup({}, () => [el("main", {}, el("h1", { tabindex: "0" }))])
    await navigator.navigate("/plain")
    const h1 = headingOf(last())
    expect(doc().activeElement).toBe(h1)
    h1.blur()
    expect(h1.attrs.get("tabindex")).toBe("0")
  })

  test("the #hash target wins over [autofocus] and the h1, and gets tabindex -1", async () => {
    let target!: FakeEl
    const { navigator, last } = focusSetup({}, () => {
      target = el("section", { id: "part" })
      return [el("main", {}, el("button", { autofocus: "" }), el("h1"), target)]
    })
    doc().getElementById = (id) => (id === "part" ? target : null)
    await navigator.navigate("/plain#part")
    expect(doc().activeElement).toBe(target)
    expect(target.attrs.get("tabindex")).toBe("-1")
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("a #hash with no element falls back to the h1", async () => {
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain#nowhere")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test("[autofocus] wins over the h1 and gets no tabindex", async () => {
    const { navigator, last } = focusSetup({}, () => [el("main", {}, el("h1"), el("button", { autofocus: "" }))])
    await navigator.navigate("/plain")
    const button = last()[0]!.children[1]!
    expect(doc().activeElement).toBe(button)
    expect(button.attrs.has("tabindex")).toBe(false)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("a page with no h1 puts the focus on the root", async () => {
    const { navigator, fakeRoot } = focusSetup({}, () => [el("main")])
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(fakeRoot)
    expect(fakeRoot.attrs.get("tabindex")).toBe("-1")
    fakeRoot.blur()
    expect(fakeRoot.attrs.has("tabindex")).toBe(false)
  })

  test('app.navigation.focus "root" goes to the root, even with an h1', async () => {
    const { navigator, fakeRoot, last } = focusSetup({
      navigation: { focus: "root" },
      app: testApp({ config: { public: {}, routeAnnouncer: false } }),
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(fakeRoot)
    expect(headingOf(last()).focusOptions).toEqual([])
    expect(observers).toBe(0)
  })

  test('app.navigation.focus "none" moves nothing and observes nothing', async () => {
    const before = el("input", { type: "checkbox" })
    doc().activeElement = before
    const { navigator, last } = focusSetup({
      navigation: { focus: "none" },
      app: testApp({ config: { public: {}, routeAnnouncer: false } }),
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
    expect(observers).toBe(0)
  })

  test("the default observes the update to find the entering elements", async () => {
    const { navigator } = focusSetup()
    await navigator.navigate("/plain")
    expect(observers).toBe(1)
  })

  test("an update that added no element searches the root", async () => {
    const fakeRoot = new FakeEl("root")
    const h1 = el("h1")
    fakeRoot.appendChild(el("main", {}, h1))
    stubGlobal(
      "MutationObserver",
      class {
        observe() {}
        disconnect() {}
        takeRecords() {
          return []
        }
      },
    )
    navigator = makeNavigator({
      root: fakeRoot as unknown as Element,
      routes: [page("index", "/"), page("plain", "/plain")],
      baseURL: "/",
      payload: {},
      adapter: { update() {} },
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(h1)
  })

  test("keepFocus: true and scroll: false move no focus", async () => {
    const before = el("a")
    doc().activeElement = before
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain", { keepFocus: true })
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
    await navigator.navigate("/other", { scroll: false })
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test('a link inside data-hamur-keepfocus moves no focus; "false" on the closest one turns it back on', async () => {
    const before = el("a")
    doc().activeElement = before
    const { navigator, last } = focusSetup()
    stubGlobal("HTMLAnchorElement", Object)
    const click = async (href: string, keep: string | null) => {
      const target = {
        getAttribute: (name: string) => (name === "href" ? href : null),
        hasAttribute: () => false,
        closest: (selector: string) =>
          selector === "[data-hamur-keepfocus]" && keep !== null ? { getAttribute: () => keep } : null,
      }
      for (const fn of documentListeners.get("click") ?? [])
        fn({ target: { closest: () => target }, button: 0, defaultPrevented: false, preventDefault() {} } as never)
      await until(() => new URL(location.href).pathname === href && navigator.get().state === "idle")
    }
    await click("/plain", "")
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
    await click("/other", "false")
    expect(doc().activeElement).toBe(headingOf(last()))
    expect(navigator.get().state).toBe("idle")
  })

  test('a link inside data-hamur-scroll="false" navigates with scroll: false', async () => {
    const before = el("a")
    doc().activeElement = before
    const { navigator, last } = focusSetup()
    stubGlobal("HTMLAnchorElement", Object)
    const click = async (href: string, scroll: string | null) => {
      const target = {
        getAttribute: (name: string) => (name === "href" ? href : null),
        hasAttribute: () => false,
        closest: (selector: string) =>
          selector === "[data-hamur-scroll]" && scroll !== null ? { getAttribute: () => scroll } : null,
      }
      for (const fn of documentListeners.get("click") ?? [])
        fn({ target: { closest: () => target }, button: 0, defaultPrevented: false, preventDefault() {} } as never)
      await until(() => new URL(location.href).pathname === href && navigator.get().state === "idle")
    }
    await click("/plain", "false")
    expect(doc().activeElement).toBe(before)
    expect(headingOf(last()).focusOptions).toEqual([])
    await click("/other", "true")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test('data-hamur-reload and data-hamur-replace are read from the closest element carrying each, "false" turning it off', async () => {
    const { trees } = focusSetup()
    stubGlobal("HTMLAnchorElement", Object)
    const click = async (href: string, carried: Record<string, string>) => {
      let prevented = false
      const before = trees.length
      const target = {
        getAttribute: (name: string) => (name === "href" ? href : null),
        hasAttribute: () => false,
        closest: (selector: string) => {
          const name = selector.slice(1, -1)
          return name in carried ? { getAttribute: () => carried[name] ?? null } : null
        },
      }
      for (const fn of documentListeners.get("click") ?? [])
        fn({
          target: { closest: () => target },
          button: 0,
          defaultPrevented: false,
          preventDefault: () => void (prevented = true),
        } as never)
      if (prevented) await until(() => trees.length > before && navigator!.get().state === "idle")
      else await Bun.sleep(20)
      return prevented
    }
    const length = history.length
    expect(await click("/plain", { "data-hamur-reload": "" })).toBe(false)
    expect(trees).toHaveLength(0)
    expect(await click("/plain", { "data-hamur-reload": "false" })).toBe(true)
    expect(trees).toHaveLength(1)
    expect(history.length).toBe(length + 1)
    expect(await click("/other", { "data-hamur-replace": "" })).toBe(true)
    expect(trees).toHaveLength(2)
    expect(history.length).toBe(length + 1)
    expect(location.href).toBe("http://localhost/other")
    expect(await click("/plain", { "data-hamur-replace": "false" })).toBe(true)
    expect(trees).toHaveLength(3)
    expect(history.length).toBe(length + 2)
  })

  test("a link's onBeforeNavigate runs after the hooks and nav.cancel() stops its click", async () => {
    const { navigator, trees } = focusSetup()
    stubGlobal("HTMLAnchorElement", Object)
    const order: string[] = []
    navigator.onBeforeNavigate(() => order.push("hook"))
    const target = {
      getAttribute: (name: string) => (name === "href" ? "/plain" : null),
      hasAttribute: () => false,
      closest: () => null,
    }
    setLinkState(target, undefined, (nav) => {
      order.push("link")
      nav.cancel()
    })
    for (const fn of documentListeners.get("click") ?? [])
      fn({ target: { closest: () => target }, button: 0, defaultPrevented: false, preventDefault() {} } as never)
    await until(() => order.length === 2)
    await Bun.sleep(20)
    expect(order).toEqual(["hook", "link"])
    expect(trees).toHaveLength(0)
    expect(navigator.get().state).toBe("idle")
  })

  test("a query-only change of the same page moves no focus", async () => {
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(headingOf(last()))
    await navigator.navigate("/plain?q=1")
    expect(headingOf(last()).focusOptions).toEqual([])
    await navigator.navigate("/other")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test("a text input that has the focus keeps it; a checkbox does not", async () => {
    const field = el("input", { type: "search" })
    doc().activeElement = field
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(field)
    expect(headingOf(last()).focusOptions).toEqual([])
    const box = el("input", { type: "checkbox" })
    doc().activeElement = box
    await navigator.navigate("/other")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test("a textarea and role=textbox keep the focus", async () => {
    const { navigator, last } = focusSetup()
    for (const [index, field] of [
      el("textarea"),
      el("div", { role: "textbox" }),
      el("div", { role: "combobox" }),
    ].entries()) {
      doc().activeElement = field
      await navigator.navigate(index % 2 ? "/plain" : "/other")
      expect(doc().activeElement).toBe(field)
      expect(headingOf(last()).focusOptions).toEqual([])
    }
  })

  test("an element the app focused during the update keeps the focus", async () => {
    const { navigator, last } = focusSetup({}, () => {
      const button = el("button")
      const main = el("main", {}, el("h1"), button)
      button.focus()
      return [main]
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(last()[0]!.children[1]!)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("a shallow navigation and navigate with refreshAll move no focus", async () => {
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    const shown = doc().activeElement
    await navigator.navigate("/plain", { refreshAll: true })
    expect(doc().activeElement).toBe(shown)
    expect(headingOf(last()).focusOptions).toEqual([])
    await navigator.navigate("/plain?x=1", { shallow: true })
    expect(doc().activeElement).toBe(shown)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("refresh() moves no focus", async () => {
    const { navigator } = focusSetup()
    await navigator.navigate("/plain")
    const shown = doc().activeElement
    await navigator.refresh()
    expect(doc().activeElement).toBe(shown)
  })

  test("a navigation superseded while the scroll frame runs moves no focus", async () => {
    let once = false
    const { navigator, trees } = focusSetup({}, () => {
      if (!once) {
        once = true
        setTimeout(() => void navigator.navigate("/other"), 0)
      }
      return [el("main", {}, el("h1"))]
    })
    await navigator.navigate("/plain")
    await until(() => trees.length === 2 && navigator.get().state === "idle")
    expect(headingOf(trees[0]!).focusOptions).toEqual([])
    expect(doc().activeElement).toBe(headingOf(trees[1]!))
  })

  test("a hidden [autofocus] element falls through to the h1", async () => {
    const { navigator, last } = focusSetup({}, () => [
      el("main", {}, el("button", { autofocus: "", hidden: "" }), el("h1")),
    ])
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(headingOf(last()))
  })

  test("an h1 that cannot take the focus falls through to the next h1", async () => {
    const { navigator, last } = focusSetup({}, () => [el("main", {}, el("h1", { hidden: "" }), el("h1"))])
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(last()[0]!.children[1]!)
    expect(headingOf(last()).attrs.has("tabindex")).toBe(false)
  })

  test("a page whose only h1 cannot take the focus puts it on the root", async () => {
    const { navigator, fakeRoot, last } = focusSetup({}, () => [el("main", {}, el("h1", { hidden: "" }))])
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(fakeRoot)
    expect(headingOf(last()).attrs.has("tabindex")).toBe(false)
  })

  test("a #hash target that cannot take the focus falls through to the h1", async () => {
    let target!: FakeEl
    const { navigator, last } = focusSetup({}, () => {
      target = el("section", { id: "part", hidden: "" })
      return [el("main", {}, target, el("h1"))]
    })
    doc().getElementById = (id) => (id === "part" ? target : null)
    await navigator.navigate("/plain#part")
    expect(doc().activeElement).toBe(headingOf(last()))
    expect(target.attrs.has("tabindex")).toBe(false)
  })

  test("a contenteditable ancestor makes the focused element a text entry", async () => {
    const host = el("div", { contenteditable: "" }, el("span"))
    doc().activeElement = host.children[0]!
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(host.children[0]!)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  test("a text field inside a shadow root keeps the focus", async () => {
    const field = el("input", { type: "text" })
    const host = el("my-search")
    ;(host as unknown as { shadowRoot: unknown }).shadowRoot = { activeElement: field }
    doc().activeElement = host
    const { navigator, last } = focusSetup()
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(host)
    expect(headingOf(last()).focusOptions).toEqual([])
  })

  function patchedInPlace(update: (main: FakeEl) => void) {
    const fakeRoot = new FakeEl("root")
    const h1 = el("h1")
    const main = el("main", {}, h1)
    fakeRoot.appendChild(main)
    const records: unknown[] = []
    stubGlobal(
      "MutationObserver",
      class {
        observe() {}
        disconnect() {}
        takeRecords() {
          return records.splice(0)
        }
      },
    )
    navigator = makeNavigator({
      root: fakeRoot as unknown as Element,
      routes: [page("index", "/"), page("plain", "/plain")],
      baseURL: "/",
      payload: {},
      adapter: {
        update() {
          update(main)
          records.push({
            type: "childList",
            target: main,
            removedNodes: [],
            addedNodes: [main.children.at(-1)],
            nextSibling: null,
          })
        },
      },
    })
    return { h1, main, navigator: navigator! }
  }

  test("an update that adds one small element still focuses the page's h1", async () => {
    const { h1, navigator } = patchedInPlace((main) => void main.appendChild(el("li")))
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(h1)
  })

  test("an element the app focused outside the entering elements keeps the focus", async () => {
    const outside = el("input", { type: "checkbox" })
    const { h1, navigator } = patchedInPlace((main) => {
      main.appendChild(outside)
      main.appendChild(el("li"))
      outside.focus()
    })
    await navigator.navigate("/plain")
    expect(doc().activeElement).toBe(outside)
    expect(h1.focusOptions).toEqual([])
  })

  test("a superseded render that settles late does not stop the observer of the newer navigation", async () => {
    const fakeRoot = new FakeEl("root")
    const decoy = el("h1")
    fakeRoot.appendChild(decoy)
    const live: Array<{ records: unknown[]; on: boolean }> = []
    stubGlobal(
      "MutationObserver",
      class {
        state = { records: [] as unknown[], on: true }
        constructor() {
          live.push(this.state)
        }
        observe() {}
        disconnect() {
          this.state.on = false
        }
        takeRecords() {
          return this.state.records.splice(0)
        }
      },
    )
    const gates: Array<() => void> = []
    const headings: FakeEl[] = []
    navigator = makeNavigator({
      root: fakeRoot as unknown as Element,
      routes: [page("index", "/"), page("plain", "/plain"), page("other", "/other")],
      baseURL: "/",
      payload: {},
      adapter: {
        update() {
          const h1 = el("h1")
          headings.push(h1)
          const main = el("main", {}, h1)
          fakeRoot.appendChild(main)
          for (const state of live)
            if (state.on)
              state.records.push({
                type: "childList",
                target: fakeRoot,
                removedNodes: [],
                addedNodes: [main],
                nextSibling: null,
              })
          return new Promise<void>((resolve) => gates.push(resolve))
        },
      },
    })
    const older = navigator.navigate("/plain")
    await until(() => gates.length === 1)
    const newer = navigator.navigate("/other")
    await until(() => gates.length === 2)
    gates[0]!()
    await Bun.sleep(5)
    gates[1]!()
    await Promise.all([older, newer])
    expect(doc().activeElement).toBe(headings[1]!)
    expect(decoy.focusOptions).toEqual([])
  })

  const until = async (test: () => boolean) => {
    for (let tries = 0; tries < 500 && !test(); tries++) await Bun.sleep(1)
    expect(test()).toBe(true)
  }
})

describe("route announcer", () => {
  interface Region {
    id: string
    textContent: string
    attrs: Map<string, string>
    style: { cssText: string }
    setAttribute(name: string, value: string): void
    removeAttribute(name: string): void
    remove(): void
  }
  let regions: Region[]
  let title: string

  beforeEach(() => {
    regions = []
    title = ""
    const fake = document as unknown as {
      title: string
      body: { append(element: Region): void }
      createElement(): Region
    }
    Object.defineProperty(fake, "title", { configurable: true, get: () => title })
    fake.body.append = (element) => void regions.push(element)
    fake.createElement = () => {
      const attrs = new Map<string, string>()
      return {
        id: "",
        textContent: "",
        attrs,
        style: { cssText: "" },
        setAttribute: (name, value) => void attrs.set(name, value),
        removeAttribute: (name) => void attrs.delete(name),
        remove() {},
      }
    }
  })

  const announcing = (app: AppContext = testApp(), update: () => void = () => {}) =>
    (navigator = makeNavigator({
      app,
      root,
      routes: [page("index", "/"), page("plain", "/plain"), page("other", "/other")],
      baseURL: "/",
      payload: {},
      adapter: { update },
    }))
  const settle = () => Bun.sleep(70)
  const announcedAs = (text: string) => until(() => regions[0]?.textContent === text)

  test("the page's title is announced once the navigation committed, after the 50 ms gap", async () => {
    title = "Plain page"
    await announcing().navigate("/plain")
    expect(regions).toHaveLength(1)
    expect(regions[0]!.id).toBe("__hamur_announcer")
    expect(regions[0]!.textContent).toBe("")
    expect(regions[0]!.attrs.get("aria-live")).toBe("polite")
    expect(regions[0]!.attrs.get("aria-atomic")).toBe("true")
    expect(regions[0]!.attrs.get("role")).toBe("status")
    await announcedAs("Plain page")
    expect(regions[0]!.textContent).toBe("Plain page")
  })

  test("a page with no title is announced by its path", async () => {
    await announcing().navigate("/plain")
    await announcedAs("/plain")
    expect(regions[0]!.textContent).toBe("/plain")
  })

  test("app.routeAnnouncer politeness assertive gives aria-live assertive and role alert", async () => {
    await announcing(testApp({ config: { public: {}, routeAnnouncer: { politeness: "assertive" } } })).navigate(
      "/plain",
    )
    expect(regions[0]!.attrs.get("aria-live")).toBe("assertive")
    expect(regions[0]!.attrs.get("role")).toBe("alert")
  })

  test("app.routeAnnouncer false creates no region", async () => {
    await announcing(testApp({ config: { public: {}, routeAnnouncer: false } })).navigate("/plain")
    await settle()
    expect(regions).toHaveLength(0)
  })

  test("a call during the navigation replaces its text", async () => {
    const app = testApp()
    title = "Plain page"
    await announcing(app, () => createRouteAnnouncer(app).polite("Results")).navigate("/plain")
    await announcedAs("Results")
    expect(regions[0]!.textContent).toBe("Results")
  })

  test("the same page with another query, a shallow navigation and refresh announce nothing", async () => {
    title = "Plain page"
    const made = announcing()
    await made.navigate("/plain")
    await announcedAs("Plain page")
    regions[0]!.textContent = "kept"
    await made.navigate("/plain?q=b")
    await made.navigate("/plain#part")
    await made.navigate("/plain?q=c", { shallow: true })
    await made.refresh()
    await settle()
    expect(regions[0]!.textContent).toBe("kept")
    expect(regions).toHaveLength(1)
  })

  test("the same text on the next page is announced again", async () => {
    title = "Same"
    const made = announcing()
    await made.navigate("/plain")
    await announcedAs("Same")
    expect(regions[0]!.textContent).toBe("Same")
    await made.navigate("/other")
    expect(regions[0]!.textContent).toBe("")
    await announcedAs("Same")
    expect(regions[0]!.textContent).toBe("Same")
  })

  test("a page announced under keepFocus and scroll false still announces", async () => {
    title = "Quiet"
    await announcing().navigate("/plain", { keepFocus: true, scroll: false })
    await announcedAs("Quiet")
    expect(regions[0]!.textContent).toBe("Quiet")
  })

  test("a committed navigation is announced when the next one is hash-only on the new page", async () => {
    title = "New page"
    let made: Navigator | undefined
    let first = true
    made = announcing(testApp(), () => {
      if (!first) return
      first = false
      setTimeout(() => void made!.navigate("/plain#part"), 0)
    })
    await made.navigate("/plain")
    await announcedAs("New page")
    expect(regions).toHaveLength(1)
    expect(regions[0]!.textContent).toBe("New page")
  })

  test("destroy stops a pending announcement", async () => {
    const made = announcing()
    title = "Gone"
    await made.navigate("/plain")
    made.destroy()
    await settle()
    expect(regions[0]!.textContent).toBe("")
  })
})

describe("speculated", () => {
  const g = globalThis as Record<string, unknown>
  const KEYS = ["document", "HTMLScriptElement", "URLPattern"]
  let saved: Record<string, unknown>
  const RULES = JSON.stringify({
    prefetch: [
      {
        source: "document",
        eagerness: "moderate",
        where: {
          and: [
            { href_matches: "/app/*" },
            { selector_matches: "a[data-hamur-reload]" },
            {
              not: {
                or: [
                  { href_matches: "/app/_hamur/*" },
                  { href_matches: "/app/robots.txt" },
                  { href_matches: "/app/old{/}?" },
                  { href_matches: "/app/legacy{/*}?" },
                  { selector_matches: '[data-hamur-prefetch="none"]' },
                ],
              },
            },
          ],
        },
      },
    ],
  })
  /** Only the URL pattern forms the rules write: literal text, `*`, `{/}?` and `{/*}?`. */
  class PathPattern {
    private regex: RegExp
    constructor(pattern: string) {
      const source = pattern
        .replace(/[.+?^$()|[\]\\]/g, "\\$&")
        .replace("{/*}\\?", "(?:/.*)?")
        .replace("{/}\\?", "/?")
        .replace(/(?<!\.)\*/g, ".*")
      this.regex = new RegExp(`^${source}$`)
    }
    test(input: string) {
      return this.regex.test(new URL(input).pathname)
    }
  }
  const setRules = (text: string | null, { pattern = true, supported = true } = {}) => {
    g.document = {
      baseURI: "http://localhost/app/",
      querySelector: (selector: string) =>
        text !== null && selector === 'script[type="speculationrules"]' ? { textContent: text } : null,
    }
    g.HTMLScriptElement = { supports: (type: string) => supported && type === "speculationrules" }
    g.URLPattern = pattern ? PathPattern : undefined
  }
  const anchor = (path: string, attrs: Record<string, string> = { "data-hamur-reload": "" }) =>
    ({
      href: `http://localhost${path}`,
      hasAttribute: (name: string) => name in attrs,
      getAttribute: (name: string) => attrs[name] ?? null,
    }) as unknown as Element

  beforeEach(() => {
    saved = Object.fromEntries(KEYS.map((key) => [key, g[key]]))
  })
  afterEach(() => {
    for (const key of KEYS) g[key] = saved[key]
  })

  test("a reload or external link the rules select is speculated; one they leave out, or outside baseURL, is not", () => {
    setRules(RULES)
    expect(speculated(anchor("/app/about"))).toBe(true)
    expect(speculated(anchor("/app/about", { rel: "noopener External" }))).toBe(true)
    for (const path of [
      "/app/robots.txt",
      "/app/old",
      "/app/old/",
      "/app/legacy",
      "/app/legacy/a/b",
      "/app/_hamur/x.js",
      "/elsewhere",
    ])
      expect(speculated(anchor(path)), path).toBe(false)
    expect(speculated(anchor("/app/about", { "data-hamur-reload": "", "data-hamur-prefetch": "none" }))).toBe(false)
    expect(speculated(anchor("/app/about", {}))).toBe(false)
  })

  test("without rules, readable rules, URLPattern or support, nothing is speculated, so the navigator prefetches as before", () => {
    for (const [text, options] of [
      [null, {}],
      ["{", {}],
      ["{}", {}],
      [RULES, { pattern: false }],
      [RULES, { supported: false }],
    ] as const) {
      setRules(text, options)
      expect(speculated(anchor("/app/about"))).toBe(false)
    }
  })
})

describe("link pending marks", () => {
  class Anchor {
    attrs = new Map<string, string>()
    classes = new Set<string>()
    constructor(href: string) {
      this.attrs.set("href", href)
      this.attrs.set("data-hamur-prefetch", "hover")
    }
    getAttribute(name: string) {
      return this.attrs.get(name) ?? null
    }
    setAttribute(name: string, value: string) {
      this.attrs.set(name, value)
    }
    removeAttribute(name: string) {
      this.attrs.delete(name)
    }
    classList = {
      add: (...tokens: string[]) => tokens.forEach((token) => this.classes.add(token)),
      remove: (...tokens: string[]) => tokens.forEach((token) => this.classes.delete(token)),
      contains: (token: string) => this.classes.has(token),
    }
    get marked() {
      return this.attrs.get("aria-busy") === "true" && this.classes.has("router-link-pending")
    }
    get clean() {
      return !this.attrs.has("aria-busy") && this.classes.size === 0
    }
  }
  const slow = (name: string, path: string, ms = 60): LazyRoute => ({
    ...page(name, path),
    hasLoader: true,
    sharedLoader: async () => ({ load: () => Bun.sleep(ms).then(() => ({})) }),
  })
  let anchors: Anchor[]

  function open(extra: Partial<NavigatorOptions> = {}, updates: string[] = []) {
    anchors = [new Anchor("/slow"), new Anchor("/other"), new Anchor("/plain")]
    ;(document as unknown as { querySelectorAll: (selector: string) => Anchor[] }).querySelectorAll = (selector) =>
      selector.startsWith("a[data-hamur-prefetch]") ? anchors : []
    const redirecting: LazyRoute = {
      ...page("old", "/old"),
      component: async () => ({ default: "old", meta: { middleware: [() => redirect("/slow")] } }),
    }
    navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        slow("slow", "/slow"),
        page("plain", "/plain"),
        redirecting,
        { ...slow("held", "/held"), pending: async () => ({ default: "Pending" }) },
      ],
      baseURL: "/",
      payload: {},
      adapter: { update: (ctx) => void updates.push(ctx.tree.components.map((entry) => entry.id).join(",")) },
      ...extra,
    })
    return navigator
  }

  test("the anchor of the target is marked while the navigation runs and clean once it ended; the others never are", async () => {
    const app = open()
    const done = app.navigate("/slow")
    await until(() => anchors[0]!.marked)
    expect(anchors.map((anchor) => anchor.marked)).toEqual([true, false, false])
    expect(anchors[1]!.clean && anchors[2]!.clean).toBe(true)
    await done
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("a navigation a guard cancelled leaves nothing marked", async () => {
    const app = open()
    app.beforeEach((to) => to.path !== "/slow")
    await app.navigate("/slow").catch(() => {})
    await Bun.sleep(5)
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("a superseded navigation hands the marks to the one that replaced it", async () => {
    const app = open()
    const first = app.navigate("/slow").catch(() => {})
    await until(() => anchors[0]!.marked)
    expect(anchors[0]!.marked).toBe(true)
    await app.navigate("/plain")
    await first
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("a redirect moves the marks to the anchors of the new target", async () => {
    const app = open()
    anchors.push(new Anchor("/old"))
    const seen: boolean[][] = []
    app.subscribe(() => seen.push(anchors.map((anchor) => anchor.marked)))
    const done = app.navigate("/old")
    await until(() => anchors[0]!.marked)
    expect(anchors.map((anchor) => anchor.marked)).toEqual([true, false, false, false])
    await done
    expect(seen).toContainEqual([false, false, false, true])
    expect(seen).toContainEqual([true, false, false, false])
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("an aria-busy the app set is kept", async () => {
    const app = open()
    anchors[0]!.attrs.set("aria-busy", "false")
    const done = app.navigate("/slow")
    await until(() => anchors[0]!.classes.has("router-link-pending"))
    expect(anchors[0]!.getAttribute("aria-busy")).toBe("false")
    await done
    expect(anchors[0]!.getAttribute("aria-busy")).toBe("false")
  })

  test("an anchor added before the pending tree paints is marked by that paint", async () => {
    const updates: string[] = []
    let showPending = () => {}
    const pendingReady = new Promise<void>((resolve) => (showPending = resolve))
    let finish = () => {}
    const finished = new Promise<void>((resolve) => (finish = resolve))
    const shell: LazyRoute = {
      ...page("shell", "/shell"),
      children: [
        page("shell-a", "/shell/a"),
        {
          ...page("shell-held", "/shell/held"),
          hasLoader: true,
          sharedLoader: async () => ({ load: () => finished.then(() => ({})) }),
          pending: () => pendingReady.then(() => ({ default: "Pending" })),
        },
      ],
    }
    const app = open({ routes: [page("index", "/"), shell], navigation: { pendingMs: 30, pendingMinMs: 0 } }, updates)
    await app.navigate("/shell/a")
    updates.length = 0
    const done = app.navigate("/shell/held")
    await until(() => app.get().state === "loading")
    const added = new Anchor("/shell/held")
    anchors.push(added)
    expect(added.clean).toBe(true)
    showPending()
    await until(() => updates.some((ids) => ids.includes("shell-held:pending")) && added.marked)
    expect(updates.some((ids) => ids.includes("shell-held:pending"))).toBe(true)
    expect(added.marked).toBe(true)
    finish()
    await done
    expect(added.clean).toBe(true)
  })

  test("without the pending-components feature a navigation still turns pending true and paints no pending tree", async () => {
    const updates: string[] = []
    let finish = () => {}
    const finished = new Promise<void>((resolve) => (finish = resolve))
    const shell: LazyRoute = {
      ...page("shell", "/shell"),
      children: [
        page("shell-a", "/shell/a"),
        {
          ...page("shell-held", "/shell/held"),
          hasLoader: true,
          sharedLoader: async () => ({ load: () => finished.then(() => ({})) }),
          pending: async () => ({ default: "Pending" }),
        },
      ],
    }
    const app = open(
      {
        routes: [page("index", "/"), shell],
        navigation: { pendingMs: 30, pendingMinMs: 0 },
        features: { pendingComponents: undefined },
      },
      updates,
    )
    await app.navigate("/shell/a")
    updates.length = 0
    const done = app.navigate("/shell/held")
    await until(() => app.get().pending)
    await Bun.sleep(30)
    expect(updates.some((ids) => ids.includes("shell-held:pending"))).toBe(false)
    finish()
    await done
    expect(updates.at(-1)).toContain("shell-held")
  })

  test("a rewritten route is pending under the URL asked for", async () => {
    open({
      routes: [page("index", "/"), slow("new-x", "/new/:x")],
      paths: { server: [], public: [], proxy: [], redirect: [], rewrite: [["/old/**", "/new/**"]] },
    })
    anchors.length = 0
    anchors.push(new Anchor("/old/a"), new Anchor("/other"))
    const done = navigator!.navigate("/old/a")
    await until(() => anchors[0]!.marked)
    expect(anchors.map((anchor) => anchor.marked)).toEqual([true, false])
    await done
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
  })

  test("a link to the URL before trailingSlash redirect canonicalised it is pending", async () => {
    open({ routes: [page("index", "/"), slow("slow", "/slow")], trailingSlash: "redirect" })
    anchors.length = 0
    anchors.push(new Anchor("/slow/"))
    const done = navigator!.navigate("/slow/")
    await until(() => anchors[0]!.marked)
    expect(anchors[0]!.marked).toBe(true)
    await done
    expect(anchors[0]!.clean).toBe(true)
  })

  test("restoring the page from the bfcache marks the anchors of the navigation still in flight again", async () => {
    const app = open()
    const done = app.navigate("/slow")
    await until(() => anchors[0]!.marked)
    for (const fn of windowListeners.get("pagehide") ?? []) fn({} as never)
    expect(anchors[0]!.clean).toBe(true)
    for (const fn of windowListeners.get("pageshow") ?? []) fn({ persisted: false } as never)
    expect(anchors[0]!.clean).toBe(true)
    for (const fn of windowListeners.get("pageshow") ?? []) fn({ persisted: true } as never)
    expect(anchors[0]!.marked).toBe(true)
    await done
    expect(anchors[0]!.clean).toBe(true)
  })

  test("the link marks and a useLinkStatus() read through get() do not hold the commit", async () => {
    let release = () => {}
    const loaded = new Promise<void>((resolve) => (release = resolve))
    const app = open({
      routes: [
        page("index", "/"),
        {
          ...page("slow", "/slow"),
          hasLoader: true,
          sharedLoader: async () => ({ load: () => loaded.then(() => ({})) }),
        },
      ],
      navigation: { pendingMs: 20, pendingMinMs: 600_000 },
    })
    const done = app.navigate("/slow")
    await until(() => app.peek().pending && anchors[0]!.marked)
    expect(linkPending("/slow", app.get())).toBe(true)
    release()
    await until(() => new URL(location.href).pathname === "/slow")
    await done
    expect(anchors[0]!.clean).toBe(true)
  })

  test("destroy while a navigation runs leaves nothing marked", async () => {
    const app = open()
    const done = app.navigate("/slow").catch(() => {})
    await until(() => anchors[0]!.marked)
    expect(anchors[0]!.marked).toBe(true)
    app.destroy()
    expect(anchors.every((anchor) => anchor.clean)).toBe(true)
    await done
  })
})

describe("DOM events", () => {
  const record = (types: string[]) => {
    const seen: Array<{ type: string; detail: unknown }> = []
    for (const type of types)
      listen(documentListeners)(
        type,
        ((event: CustomEvent) => void seen.push({ type: event.type, detail: event.detail })) as never,
      )
    return seen
  }
  const names = ["hamur:beforenavigate", "hamur:navigate", "hamur:afternavigate"]

  test("the three events fire in order once per navigation, after the hooks of their moment", async () => {
    const { navigator } = setup(async () => routesAnswer({}))
    const order: string[] = []
    for (const type of names) listen(documentListeners)(type, ((event: Event) => void order.push(event.type)) as never)
    navigator.onBeforeNavigate(() => order.push("hook:before"))
    navigator.onNavigate(() => void order.push("hook:navigate"))
    navigator.onAfterNavigate(() => order.push("hook:after"))
    await navigator.navigate("/plain?a=1")
    await settle()
    expect(order).toEqual([
      "hook:before",
      "hamur:beforenavigate",
      "hook:navigate",
      "hamur:navigate",
      "hook:after",
      "hamur:afternavigate",
    ])
  })

  test("detail carries the type and the fullPaths", async () => {
    const { navigator } = setup(async () => routesAnswer({}))
    const seen = record(names)
    await navigator.navigate("/plain?a=1")
    await settle()
    const detail = { type: "goto", from: "/", to: "/plain?a=1", appId: "hamur" }
    expect(seen).toEqual(names.map((type) => ({ type, detail })))
  })

  test("a cancelled hamur:beforenavigate leaves the URL and the page unchanged", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    const after = record(["hamur:navigate", "hamur:afternavigate"])
    listen(documentListeners)("hamur:beforenavigate", ((event: Event) => event.preventDefault()) as never)
    await navigator.navigate("/plain").catch(() => {})
    await settle()
    expect(location.href).toBe("http://localhost/")
    expect(updates).toEqual([])
    expect(after).toEqual([])
  })

  test("a listener that throws does not break the navigation", async () => {
    const { navigator, updates } = setup(async () => routesAnswer({}))
    for (const type of names)
      listen(documentListeners)(
        type,
        (() =>
          void (() => {
            throw new Error("boom")
          })()) as never,
      )
    await navigator.navigate("/plain")
    expect(updates.map((update) => update.route)).toEqual(["plain"])
  })

  test("a hash-only navigation dispatches nothing", async () => {
    const { navigator } = setup(async () => routesAnswer({}))
    const seen = record(names)
    await navigator.navigate("/#a")
    await settle()
    expect(seen).toEqual([])
  })

  test("afternavigate with type enter fires once after the first mount", async () => {
    const route = {
      name: "index",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    }
    const { navigator } = setup(async () => routesAnswer({}), { route })
    const seen = record(["hamur:afternavigate"])
    await settle()
    expect(seen).toEqual([])
    navigatorReady(navigator)
    navigatorReady(navigator)
    expect(seen).toEqual([
      { type: "hamur:afternavigate", detail: { type: "enter", from: null, to: "/", appId: "hamur" } },
    ])
  })
})

describe("blocking = false loads on client navigations", () => {
  const dash = (mod: LoaderModule, children: LazyRoute[] = []): LazyRoute => ({
    ...page("dash", "/dash"),
    hasLoader: true,
    sharedLoader: async () => mod,
    children,
  })
  const setup = (routes: LazyRoute[], options: Partial<NavigatorOptions> = {}) => {
    const updates: Array<{ route: string; data: Record<string, unknown> }> = []
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), ...routes],
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: {
        update: (ctx) =>
          void updates.push({ route: ctx.route.name, data: ctx.payload.data as Record<string, unknown> }),
      },
      ...options,
    })
    return { navigator, updates }
  }
  const within = <T>(work: Promise<T>) => Promise.race([work.then(() => "done"), Bun.sleep(3_000).then(() => "waited")])

  test("a navigation commits before the load settles, and a navigation between its children does not wait for the kept promise", async () => {
    const gate = new Promise<never>(() => {})
    const { navigator, updates } = setup([
      dash({ load: () => gate, blocking: false }, [page("dash-a", "/dash/a"), page("dash-b", "/dash/b")]),
    ])
    expect(await within(navigator.navigate("/dash/a"))).toBe("done")
    expect(updates.at(-1)!.data.dash).toBeInstanceOf(Promise)
    expect(await within(navigator.navigate("/dash/b"))).toBe("done")
    expect(updates.at(-1)!.route).toBe("dash-b")
  })

  test("a dependency recorded after the load's first await makes refresh(key) run it again", async () => {
    let runs = 0
    const load = async ({ depends }: LoaderContext) => {
      await Bun.sleep(5)
      depends("late")
      return { v: ++runs }
    }
    const { navigator } = setup([dash({ load, blocking: false })])
    await navigator.navigate("/dash")
    await until(() => runs === 1)
    await navigator.refresh("late")
    await until(() => runs === 2)
    expect(runs).toBe(2)
  })

  test("a rejected value is dropped from the loader cache, so the next navigation within staleTime runs the load again; a fulfilled one is reused", async () => {
    let runs = 0
    let finished = 0
    const load = async () => {
      runs++
      await Bun.sleep(5)
      finished++
      if (runs === 1) throw new Error("down")
      return { v: runs }
    }
    const { navigator } = setup([dash({ load, blocking: false })], { data: { staleTime: 60_000 } })
    for (let i = 0; i < 3; i++) {
      await navigator.navigate("/dash")
      await until(() => finished === runs)
      await navigator.navigate("/")
    }
    expect(runs).toBe(2)
  })

  test("a load file with head and blocking = false but no load still gives its head", async () => {
    const pushed: unknown[] = []
    const app = testApp()
    app.head = {
      ...app.head,
      push: (input: unknown) => (pushed.push(input), { patch() {}, dispose() {} }),
    } as AppContext["head"]
    const { navigator } = setup([dash({ head: () => ({ title: "Dash" }), blocking: false })], { app })
    await navigator.navigate("/dash")
    expect(pushed).toContainEqual(expect.objectContaining({ title: "Dash" }))
  })
})

describe("server-only pages", () => {
  const realParser = (globalThis as { DOMParser?: unknown }).DOMParser
  beforeEach(() => {
    ;(globalThis as { DOMParser?: unknown }).DOMParser = class {
      parseFromString(text: string) {
        const elements = [
          ...text.matchAll(
            /(<noscript>)?<hamur-component name="([^"]*)"[^>]*data-hamur-page=""[^>]*>([\s\S]*?)<\/hamur-component>/g,
          ),
        ].map(([, hidden, name, innerHTML]) => ({
          getAttribute: () => name!,
          innerHTML: innerHTML!,
          parentElement: { closest: () => (hidden ? {} : null) },
        }))
        return { querySelectorAll: () => elements }
      }
    }
  })
  afterEach(() => {
    ;(globalThis as { DOMParser?: unknown }).DOMParser = realParser
  })

  const terms: LazyRoute = {
    ...page("terms", "/terms"),
    serverOnly: true,
    component: async () => ({ default: "terms-wrapper", meta: { serverOnly: true } }),
  }
  const documentOf = (markup: string) =>
    `<html><body><button>Layout</button><hamur-component name="page:terms" uid="r1" data-hamur-page="">${markup}</hamur-component></body></html>`

  function serverOnlySetup(respond: () => Response, extra: LazyRoute[] = []) {
    const requests: string[] = []
    const painted: Array<{ route: string; key?: string; html: unknown }> = []
    navigator = makeNavigator({
      root,
      routes: [...routes, terms, ...extra],
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: {
        update: (ctx) => {
          const entry = ctx.tree.components.at(-1)!
          painted.push({
            route: ctx.route.name,
            ...(entry.key === undefined ? {} : { key: entry.key }),
            html: takeServerHTML(ctx.app, "uid", `page:${ctx.route.name}`),
          })
        },
      },
      fetch: async (input, init) => {
        requests.push(`${input} ${new Headers(init?.headers).get("accept")}`)
        return respond()
      },
    })
    return { requests, painted, navigator }
  }

  test("a navigation fetches the page's document once and paints the markup it holds, keyed by the URL", async () => {
    const { requests, painted, navigator } = serverOnlySetup(
      () => new Response(documentOf("<h1>Terms</h1>"), { headers: { "content-type": "text/html" } }),
    )
    await navigator.navigate("/terms?v=1#top")
    expect(requests).toEqual(["http://localhost/terms?v=1 text/html"])
    expect(painted).toEqual([{ route: "terms", key: "/terms?v=1", html: "<h1>Terms</h1>" }])
    expect(assigned).toEqual([])
  })

  test("an answer that is not the page's document is a full load of the target", async () => {
    const { requests, painted, navigator } = serverOnlySetup(
      () => new Response("<h1>Down</h1>", { status: 500, headers: { "content-type": "text/html" } }),
    )
    await navigator.navigate("/terms")
    expect(requests).toHaveLength(1)
    expect(painted).toEqual([])
    expect(assigned).toEqual(["http://localhost/terms"])
  })

  test("a page whose meta says serverOnly but whose build kept its component (html) is a full load, with no fetch", async () => {
    const plainTerms: LazyRoute = {
      ...page("legal", "/legal"),
      component: async () => ({ default: "legal", meta: { serverOnly: true } }),
    }
    const { requests, painted, navigator } = serverOnlySetup(() => new Response(""), [plainTerms])
    await navigator.navigate("/legal")
    expect(requests).toEqual([])
    expect(painted).toEqual([])
    expect(assigned).toEqual(["http://localhost/legal"])
  })
})

function hookSetup(
  name: string,
  update: (ctx: { route: { name: string } }) => void = () => {},
  extra: Partial<NavigatorOptions> = {},
) {
  const app = testApp()
  const calls: unknown[][] = []
  app.hooks!.hook(name as "page:start", ((...args: unknown[]) => void calls.push(args)) as never)
  navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app, adapter: { update }, ...extra })
  return { app, calls, navigator }
}

test("page:loading:start and page:loading:end fire once around each client navigation", async () => {
  const app = testApp()
  const order: string[] = []
  app.hooks!.hook("page:loading:start", () => void order.push("start"))
  app.hooks!.hook("page:loading:end", () => void order.push("end"))
  navigator = makeNavigator({
    root,
    routes,
    baseURL: "/",
    payload: {},
    app,
    adapter: { update: () => void order.push("update") },
  })
  await navigator.navigate("/plain")
  await Bun.sleep(0)
  expect(order).toEqual(["start", "update", "end"])
  await navigator.navigate("/")
  await Bun.sleep(0)
  expect(order).toEqual(["start", "update", "end", "start", "update", "end"])
})

test("link:prefetch gets the app path once per prefetch that starts a fetch, under app.baseURL too", async () => {
  const { calls, navigator: nav } = hookSetup("link:prefetch")
  await nav.prefetch("/plain")
  await nav.prefetch("https://other.example/plain")
  await Bun.sleep(0)
  expect(calls).toEqual([["/plain"]])
  nav.destroy()
  const based = hookSetup("link:prefetch", () => {}, { baseURL: "/base/", routes: [page("plain", "/plain")] })
  await based.navigator.prefetch("/base/plain?a=1")
  await Bun.sleep(0)
  expect(based.calls).toEqual([["/plain?a=1"]])
})

test("app:data:refresh gets the keys of refresh(keys) and undefined from refresh()", async () => {
  const { calls, navigator: nav } = hookSetup("app:data:refresh")
  await nav.navigate("/plain")
  await nav.refresh()
  await nav.refresh("posts")
  await nav.refresh(["a", "b"])
  await Bun.sleep(0)
  expect(calls).toEqual([[undefined], [["posts"]], [["a", "b"]]])
})

test("app:error:cleared runs once with the options, after the error store is cleared", async () => {
  const { updates, app } = errorSetup()
  const seen: unknown[] = []
  app.hooks!.hook("app:error:cleared", (options) => void seen.push([options, app.error!.get(), updates.at(-1)!.route]))
  setErrorStore(app.error)
  try {
    showError(createError({ status: 409, message: "conflict" }))
    await clearError({ redirect: "/fast" })
    expect(seen).toEqual([[{ redirect: "/fast" }, undefined, "fast"]])
    showError(createError({ status: 409, message: "conflict" }))
    await clearError()
    expect(seen.at(-1)).toEqual([{}, undefined, "fast"])
    expect(seen).toHaveLength(2)
  } finally {
    setErrorStore(undefined)
  }
})

test('the error page of /x gets url "/x" below app.baseURL too', async () => {
  const original = console.error
  console.error = () => {}
  try {
    for (const [base, path] of [
      ["/", "/fast"],
      ["/base/", "/base/fast"],
    ] as const) {
      const app = testApp()
      navigator = makeNavigator({
        root,
        routes: [page("index", "/"), page("fast", "/fast", true)],
        errorPage: "E",
        baseURL: base,
        payload: {},
        app,
        adapter: { update() {} },
        fetch: async () => jsonResponse({ routes: { fast: { error: createError({ status: 404 }) } } }),
      })
      await navigator.navigate(path)
      expect(app.error!.get()).toMatchObject({ url: "/fast", route: "fast", status: 404 })
      navigator.destroy()
    }
  } finally {
    console.error = original
  }
})

test("page:data gets each navigation's loader data once, before page:finish and the update", async () => {
  const app = testApp()
  const order: string[] = []
  app.hooks!.hook("page:data", (ctx) => void order.push("data " + ctx.route.name + " " + JSON.stringify(ctx.data)))
  app.hooks!.hook("page:finish", (route) => void order.push("finish " + route.name))
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      { ...page("inner", "/inner"), hasLoader: true, sharedLoader: async () => ({ load: () => "page" }) },
      page("plain", "/plain"),
    ],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    app,
    adapter: { update: (ctx) => void order.push("update " + ctx.route.name) },
  })
  await navigator.navigate("/inner")
  await navigator.navigate("/plain")
  await Bun.sleep(0)
  expect(order).toEqual([
    'data inner {"inner":"page"}',
    "update inner",
    "finish inner",
    "data plain {}",
    "update plain",
    "finish plain",
  ])
})

describe("an appId app on a page outside its base", () => {
  const anchor = (href: string) => ({
    getAttribute: (name: string) => (name === "href" ? href : null),
    hasAttribute: (name: string) => name === "href",
  })
  const clickOn = (target: unknown, path: unknown[]): boolean => {
    let prevented = false
    for (const fn of documentListeners.get("click") ?? [])
      fn({
        target,
        composedPath: () => path,
        button: 0,
        defaultPrevented: false,
        preventDefault: () => void (prevented = true),
      } as never)
    return prevented
  }
  beforeEach(() => {
    const { pushState, replaceState } = history
    Object.defineProperty(globalThis, "History", {
      value: { prototype: { pushState, replaceState } },
      configurable: true,
      writable: true,
    })
    Object.defineProperty(globalThis, "HTMLAnchorElement", { value: Object, configurable: true, writable: true })
  })
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).History
    delete (globalThis as Record<string, unknown>).HTMLAnchorElement
  })
  const open = () => {
    const shown: string[] = []
    const appRoot = {} as Element
    navigator = makeNavigator({
      root: appRoot,
      routes,
      baseURL: "/b/",
      appId: "b",
      start: new URL("http://localhost/b/"),
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (ctx) => void shown.push(ctx.url.pathname) },
      fetch: async () => routesAnswer({}),
    })
    return { shown, appRoot }
  }

  test("Back to the entry it started on shows its start page, and a click on that page pushes no entry", async () => {
    const { shown, appRoot } = open()
    const first = history.state
    expect(first).toMatchObject({ bIndex: 0 })
    await navigator!.navigate("/b/plain")
    expect(location.href).toBe("http://localhost/b/plain")
    pop("http://localhost/", first)
    await until(() => shown.length === 2 && navigator!.get().state === "idle")
    expect(shown).toEqual(["/b/plain", "/b/"])
    const length = history.length
    const link = anchor("/b/")
    expect(clickOn(link, [link, appRoot])).toBe(true)
    await Bun.sleep(20)
    expect(history.length).toBe(length)
  })

  test("a link inside another app's root nested in this one is not this app's", async () => {
    const { appRoot } = open()
    const inner = {}
    appRoots().add(inner)
    const link = anchor("/b/plain")
    expect(clickOn(link, [link, inner, appRoot])).toBe(false)
    expect(location.href).toBe("http://localhost/")
    expect(clickOn(link, [link, appRoot])).toBe(true)
    await until(() => location.href === "http://localhost/b/plain")
    expect(location.href).toBe("http://localhost/b/plain")
  })
})
