import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { clearError, createError, setErrorStore, showError } from "../error.ts"
import { navigatorReady, type Navigator, type NavigatorOptions } from "./index.ts"
import {
  bindNavigator,
  documentListeners,
  errorSetup,
  install,
  jsonResponse,
  listen,
  makeNavigator,
  page,
  readPage,
  root,
  routes,
  routesAnswer,
  settle,
  setup,
  testApp,
  uninstall,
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

test("page:data gets the values of each navigation's reads by route and name once, before page:finish and the update", async () => {
  const app = testApp()
  const order: string[] = []
  app.hooks!.hook("page:data", (ctx) => void order.push("data " + ctx.route.name + " " + JSON.stringify(ctx.data)))
  app.hooks!.hook("page:finish", (route) => void order.push("finish " + route.name))
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), readPage("inner", "/inner/:id", ({ id }) => ({ id })), page("plain", "/plain")],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    app,
    adapter: { update: (ctx) => void order.push("update " + ctx.route.name) },
  })
  await navigator.navigate("/inner/7")
  await navigator.navigate("/plain")
  await Bun.sleep(0)
  expect(order).toEqual([
    'data inner {"inner":{"page":{"id":"7"}}}',
    "update inner",
    "finish inner",
    "data plain {}",
    "update plain",
    "finish plain",
  ])
})

test("page:data has the reads of a slot the page keeps, as the payload the page is painted with", async () => {
  const app = testApp()
  const seen: unknown[] = []
  let painted: unknown
  app.hooks!.hook("page:data", ({ data }) => void seen.push(data))
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      {
        ...page("dash", "/dash"),
        slots: { side: { routes: [readPage("dash@side-a", "/dash/a", () => ({ side: "a" }))] } },
        children: [page("dash-a", "/dash/a"), readPage("dash-b", "/dash/b", () => ({ b: 1 }))],
      },
    ],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    app,
    adapter: { update: ({ payload }) => void (painted = payload.reads) },
  })
  await navigator.navigate("/dash/a")
  await navigator.navigate("/dash/b")
  const side = { "dash@side-a": { page: { side: "a" } } }
  expect(seen).toEqual([side, { ...side, "dash-b": { page: { b: 1 } } }])
  expect(painted).toEqual(seen[1])
})

test("page:data is not called by refresh()", async () => {
  const app = testApp()
  const seen: unknown[] = []
  let calls = 0
  app.hooks!.hook("page:data", ({ data }) => void seen.push(data))
  navigator = makeNavigator({
    root,
    routes: [page("index", "/"), readPage("inner", "/inner", () => ({ n: ++calls }))],
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    app,
    adapter: { update() {} },
  })
  await navigator.navigate("/inner")
  await navigator.refresh()
  await settle()
  expect([calls, seen]).toEqual([2, [{ inner: { page: { n: 1 } } }]])
})
