import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { appRoots } from "../../shared/app-id.ts"
import { createAppUpdate } from "../app-update.ts"
import { redirect } from "../redirect.ts"
import { createError, setErrorStore, showError } from "../error.ts"
import { navigatorReady, type Navigator, type NavigatorOptions } from "./index.ts"
import type { AppContext } from "../app.ts"
import { setPrerenderedData } from "../data.ts"
import { read } from "../read.ts"
import type { LayoutLoader, LazyRoute } from "../routes.ts"
import type { LoaderContext, LoaderModule } from "../loader.ts"
import { matchAppRule } from "../../shared/route-rules.ts"
import { disableScrollHandling } from "../navigation.ts"
import type { Middleware } from "../middleware.ts"
import { takeServerHTML } from "../server-component.ts"
import {
  assigned,
  bindNavigator,
  documentListeners,
  install,
  jsonResponse,
  makeNavigator,
  page,
  pop,
  quiet,
  readPage,
  renderFailureSetup,
  root,
  routes,
  routesAnswer,
  scrolled,
  seedStamp,
  settle,
  setup,
  stamp,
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

test("a route without reads does not fetch data", async () => {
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
  await navigator.replace("/post?from=old")
  expect(assigned).toEqual(["http://localhost/post", "replace http://localhost/post?from=old"])
  expect(loaded).toBe(false)
})

test("the last record decides: a full page below an island page is a client navigation", async () => {
  const child = page("docs-live", "/docs/live")
  const updates: string[] = []
  navigator = makeNavigator({
    root,
    routes: [...routes, { ...page("docs", "/docs"), islands: true, children: [child] }],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: { update: (ctx) => void updates.push(ctx.route.name) },
  })
  await navigator.navigate("/docs/live")
  expect(updates).toEqual(["docs-live"])
  expect(assigned).toEqual([])
})

test("a failing read falls back to a full load of the target", async () => {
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
    return { nav, runs }
  }

  /** `/a` is on screen; it, `/b` and their layout read one handler each, and two async-data entries are mounted. */
  function readsSetup() {
    const runs = { layout: 0, a: 0, b: 0 }
    const refreshed: string[] = []
    const app = testApp()
    const run = read(Object.assign(async () => ({ run: ++runs.layout }), { id: "layout" }))
    history.replaceState(null, "", "/a")
    const nav = makeNavigator({
      root,
      routes: [readPage("a", "/a", () => ({ a: ++runs.a })), readPage("b", "/b", () => ({ b: ++runs.b }))],
      app,
      layouts: {
        default: Object.assign(async () => ({ default: "D", reads: { run } }), {
          reads: { run: { h: "layout", code: true } },
        }) as LayoutLoader,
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
        data: {},
        reads: { "layout:default": { run: { run: 0 } }, a: { page: { a: 0 } } },
        state: {},
        config: {},
        serverRendered: true,
        loadedAt: Date.now(),
      },
      adapter: { update: () => {} },
    })
    navigator = nav
    app.asyncData!.onRefresh("one", async () => void refreshed.push("one"))
    app.asyncData!.onRefresh("two", async () => void refreshed.push("two"))
    return { nav, runs, refreshed }
  }

  test("navigate(location.pathname, { refreshAll: true }) re-runs every read, the kept layout's included, and refreshes every mounted async-data entry", async () => {
    const { nav, runs, refreshed } = readsSetup()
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
    const behaviors: Array<ScrollBehavior | undefined> = []
    ;(globalThis as { scrollTo: (options: ScrollToOptions) => void }).scrollTo = ({ left = 0, top = 0, behavior }) => {
      scrolled.push([left, top])
      behaviors.push(behavior)
      Object.assign(globalThis, { scrollX: left, scrollY: top })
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
    expect(behaviors).toEqual(["instant", "instant"])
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

test("a layout load that lists the params of the page keeps its data between two pages whose readParams differ", async () => {
  const listed: string[][] = []
  const updates: unknown[] = []
  history.replaceState(null, "", "/a")
  navigator = makeNavigator({
    root,
    routes: [
      { ...page("a", "/a"), readParams: { locale: "en" } },
      { ...page("b", "/b"), readParams: { locale: "fr" } },
    ],
    layouts: { default: async () => ({ default: "D" }) },
    layoutLoaders: ["default"],
    layoutSharedLoaders: {
      default: async () => ({
        load: ({ params }: LoaderContext) => (listed.push(Object.keys(params)), { keys: Object.keys(params) }),
      }),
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
      data: { "layout:default": { keys: [] } },
      state: {},
      config: {},
      serverRendered: true,
    },
    adapter: { update: ({ payload }) => void updates.push(payload.data) },
  })
  await navigator.navigate("/b")
  await settle()
  expect([listed, updates.at(-1)]).toEqual([[], { "layout:default": { keys: [] } }])
  await navigator.navigate("/b", { refreshAll: true })
  await settle()
  expect(listed).toEqual([[]])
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
