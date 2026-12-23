import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { createError } from "../error.ts"
import { navigatorReady, type Navigator } from "./index.ts"
import type { AppContext } from "../app.ts"
import { setBuildId, setPrerenderedData } from "../data.ts"
import type { LazyRoute } from "../routes.ts"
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
