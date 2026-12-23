import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { createError } from "../error.ts"
import { navigatorReady, type Navigator, type NavigatorOptions } from "./index.ts"
import type { AppContext } from "../app.ts"
import { setBuildId, setPrerenderedData } from "../data.ts"
import type { LazyRoute } from "../routes.ts"
import type { LoaderContext } from "../loader.ts"
import type { Middleware } from "../middleware.ts"
import { setPageLayout } from "../page-layout.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import {
  bindNavigator,
  entry,
  goes,
  install,
  jsonResponse,
  makeNavigator,
  page,
  payloadAnswer,
  pop,
  root,
  routes,
  routesAnswer,
  settle,
  setup,
  staticCleanup,
  testApp,
  uninstall,
  until,
} from "./test-helpers.ts"

let navigator: Navigator | undefined
beforeEach(install)
beforeEach(() =>
  bindNavigator((made) => {
    navigator = made
  }),
)
afterEach(() => {
  uninstall(navigator)
  navigator = undefined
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
      navigator.destroy()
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
      expect(updates.at(-1)).toBe('error Redirect loop: 20 redirects in one navigation, the last one to "/login"')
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

  test("navigate, push and replace resolve to undefined after a commit and after the error page", async () => {
    const { navigator } = routerSetup({ errorPage: "E", respond: () => new Response("", { status: 500 }) })
    expect(await navigator.navigate("/plain")).toBeUndefined()
    expect(await navigator.push("/plain#x")).toBeUndefined()
    expect(await navigator.replace("/users/5")).toBeUndefined()
    const logged = spyOn(console, "error").mockImplementation(() => {})
    try {
      expect(await navigator.navigate("/fast")).toBeUndefined()
      expect(navigator.currentRoute.path).toBe("/fast")
    } finally {
      logged.mockRestore()
    }
  })

  test("a navigation a hook, a guard, a middleware or a blocker stopped resolves to the cancelled failure", async () => {
    const { navigator, updates } = routerSetup()
    const cancelled = { type: "cancelled" as const }
    for (const stop of [
      () => navigator.onBeforeNavigate((navigation) => navigation.cancel()),
      () => navigator.beforeEach(() => false),
      () => navigator.block(() => true),
    ]) {
      const remove = stop()
      expect(await navigator.navigate("/plain")).toEqual(cancelled)
      expect(await navigator.push("/plain")).toEqual(cancelled)
      expect(await navigator.replace("/plain")).toEqual(cancelled)
      remove()
    }
    expect(updates).toEqual([])
    expect(await navigator.navigate("/plain")).toBeUndefined()
    navigator.destroy()
    const guarded = setup(async () => routesAnswer({}), {
      middleware: [{ name: "stay", load: async () => ({ default: () => false }) }],
    })
    expect(await guarded.navigator.navigate("/login")).toEqual(cancelled)
  })

  test("a navigation another one takes over resolves to the superseded failure", async () => {
    const { navigator, updates } = routerSetup()
    const first = navigator.navigate("/plain")
    const second = navigator.navigate("/users/5")
    expect(await first).toEqual({ type: "superseded" })
    expect(await second).toBeUndefined()
    expect(updates).toEqual(["/users/5"])
  })

  test("a navigation that is redirected resolves to the result of the redirect's target", async () => {
    const { navigator } = routerSetup()
    let release!: (value: boolean) => void
    navigator.beforeEach((to) => {
      if (to.path === "/login") return to.query.to as string
      if (to.path === "/fast") return false
      return to.path === "/users/6" ? new Promise<boolean>((resolve) => (release = resolve)) : true
    })
    expect(await navigator.navigate("/login?to=/plain")).toBeUndefined()
    expect(navigator.currentRoute.path).toBe("/plain")
    expect(await navigator.navigate("/login?to=/fast")).toEqual({ type: "cancelled" })
    const overtaken = navigator.navigate("/login?to=/users/6")
    await until(() => release !== undefined)
    await navigator.navigate("/users/5")
    release(true)
    expect(await overtaken).toEqual({ type: "superseded" })
    const remove = navigator.routeGuard("update", "users-id", () => "/fast")
    expect(await navigator.navigate("/users/5?x=1", { shallow: true })).toEqual({ type: "cancelled" })
    remove()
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
      input.includes("_payload.json")
        ? payloadAnswer("slow", { reads: { slow: { page: 1 } } })
        : routesAnswer({ fast: 2 }),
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
