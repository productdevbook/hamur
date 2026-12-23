import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { navigatorReady, type Navigator, type NavigatorOptions } from "./index.ts"
import { createActionRunner } from "../action-runner.ts"
import type { Handler } from "../server-function.ts"
import type { LazyRoute } from "../routes.ts"
import {
  bindNavigator,
  container,
  entry,
  goes,
  guardSetup,
  install,
  jsonResponse,
  loadPage,
  makeNavigator,
  page,
  pop,
  prefetchSetup,
  readPage,
  restoreScrollEarly,
  root,
  routes,
  routesAnswer,
  scrolled,
  settle,
  setup,
  shownData,
  testApp,
  uninstall,
  until,
  userScroll,
  windowListeners,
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

test("a pop back to the rendered page cancels the pending read of another pop", async () => {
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
  await until(() => requests.length === 1)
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

test("a back or forward before the navigator listened is handled as that popstate", async () => {
  history.replaceState({ hamurKey: "earlier", hamurIndex: 0 }, "", "/fast")
  const { updates, navigator } = setup(async () => routesAnswer({ fast: "F" }), {
    start: new URL("http://localhost/plain"),
    popped: true,
  })
  expect(entry().hamurKey).toBe("earlier")
  navigatorReady(navigator)
  await until(() => updates.length === 1)
  expect(updates).toEqual([{ route: "fast", data: { fast: "F" }, path: "/fast" }])
  expect(location.href).toBe("http://localhost/fast")
  expect(entry()).toEqual({ hamurKey: "earlier", hamurIndex: 0 })
  await until(() => navigator.get().state === "idle")
  expect(navigator.get()).toEqual({ state: "idle", pending: false })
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
  scrolled.length = 0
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

test("the browser restores the scroll of the next document, and the navigator takes it back when the page stays", async () => {
  setup(async () => routesAnswer({}))
  const unload = () => {
    for (const fn of windowListeners.get("beforeunload") ?? []) fn({} as never)
  }
  expect(history.scrollRestoration).toBe("manual")
  unload()
  expect(history.scrollRestoration).toBe("auto")
  await navigator!.navigate("/plain")
  expect(history.scrollRestoration).toBe("manual")
  unload()
  pop("/", { hamurKey: "first", hamurIndex: 0 })
  expect(history.scrollRestoration).toBe("manual")
  await until(() => navigator!.get().state === "idle" && entry().hamurKey === "first")

  const hide = () => {
    for (const fn of windowListeners.get("pagehide") ?? []) fn({} as never)
  }
  const page = globalThis as { scrollY: number }
  page.scrollY = 500
  unload()
  expect(sessionStorage.getItem("hamur:scroll")).toBeNull()
  page.scrollY = 700
  hide()
  expect(JSON.parse(sessionStorage.getItem("hamur:scroll")!).at(-1)).toEqual(["first", { x: 0, y: 700 }])
  expect(history.state).not.toHaveProperty("hamurScroll")
  expect(history.scrollRestoration).toBe("auto")
  const show = (persisted: boolean) => {
    for (const fn of windowListeners.get("pageshow") ?? []) fn({ persisted } as never)
  }
  show(false)
  expect(history.scrollRestoration).toBe("auto")
  show(true)
  expect(history.scrollRestoration).toBe("manual")
})

test("pagehide writes the scroll store to sessionStorage, and a reload scrolls back to it once the app is mounted", async () => {
  ;(globalThis as { scrollY: number }).scrollY = 1500
  setup(async () => routesAnswer({}))
  const key = entry().hamurKey
  for (const fn of windowListeners.get("pagehide") ?? []) fn({} as never)
  expect(JSON.parse(sessionStorage.getItem("hamur:scroll")!)).toEqual([[key, { x: 0, y: 1500 }]])
  navigator!.destroy()

  const original = performance.getEntriesByType
  const type = { value: "reload" }
  performance.getEntriesByType = ((name: string) =>
    name === "navigation" ? [{ type: type.value }] : []) as unknown as typeof performance.getEntriesByType
  try {
    scrolled.length = 0
    const app = testApp()
    navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app, adapter: { update() {} } })
    expect(scrolled).toEqual([])
    await app.hooks!.callHook("app:mounted", app as never)
    expect(scrolled).toEqual([[0, 1500]])
    navigator.destroy()

    type.value = "navigate"
    scrolled.length = 0
    const fresh = testApp()
    navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app: fresh, adapter: { update() {} } })
    await fresh.hooks!.callHook("app:mounted", fresh as never)
    expect(scrolled).toEqual([])
  } finally {
    performance.getEntriesByType = original
  }
})

test("a reload that the early restore reached, or that the visitor scrolled on, is not scrolled again when the app is mounted", async () => {
  const page = globalThis as unknown as { scrollY: number; document: { getElementById(id: string): unknown } }
  const nav = container("nav")
  ;(document as unknown as { querySelectorAll: unknown }).querySelectorAll = () => [nav]
  history.replaceState({ hamurKey: "first", hamurIndex: 0 }, "")
  sessionStorage.setItem(
    "hamur:scroll",
    JSON.stringify([["first", { x: 0, y: 300, containers: { nav: { x: 0, y: 50 } } }]]),
  )
  page.document.getElementById = (id) => (id === "root" ? { hasChildNodes: () => true } : null)
  const original = performance.getEntriesByType
  performance.getEntriesByType = ((name: string) =>
    name === "navigation" ? [{ type: "reload" }] : []) as unknown as typeof performance.getEntriesByType
  const mounted = async (window: number, moved?: { window?: number; container?: number }) => {
    page.scrollY = window
    restoreScrollEarly({ rootId: "root" })
    scrolled.length = 0
    nav.scrollTop = 0
    const app = testApp()
    navigator?.destroy()
    navigator = makeNavigator({ root, routes, baseURL: "/", payload: {}, app, adapter: { update() {} } })
    if (moved?.window !== undefined) page.scrollY = moved.window
    if (moved?.container !== undefined) nav.scrollTop = moved.container
    await app.hooks!.callHook("app:mounted", app as never)
  }
  try {
    await mounted(300)
    expect(scrolled).toEqual([])
    expect(nav.scrollTop).toBe(50)
    await mounted(120)
    expect(scrolled).toEqual([[0, 300]])
    await mounted(300, { window: 900, container: 7 })
    expect(scrolled).toEqual([])
    expect(nav.scrollTop).toBe(7)
    await mounted(120, { window: 900 })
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

describe("history restore", () => {
  /** A `load` of `/slow` depends on `posts`, one of `/fast` on `users`. */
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
    const { navigator, paths } = restoreSetup({
      routes: [page("index", "/"), loadPage("slow", "/slow"), loadPage("fast", "/fast")],
    })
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

describe("back and forward between two queries of one page", () => {
  function paged(extra: Partial<NavigatorOptions> = {}, loads = false) {
    const updates: unknown[] = []
    const runs: string[] = []
    const give = (at: string) => (runs.push(at), { page: at })
    const list: LazyRoute = loads
      ? {
          ...loadPage("list", "/list"),
          sharedLoader: async () => ({ load: ({ url }) => give(url.searchParams.get("page") ?? "1") }),
        }
      : readPage("list", "/list", ({ page = "1" }) => give(String(page)), ["page"])
    navigator = makeNavigator({
      root,
      routes: [page("index", "/"), list],
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (ctx) => void updates.push(shownData(ctx.payload)) },
      ...extra,
    })
    return { navigator, updates, runs }
  }

  test("back and forward show the data of the entry they land on with no read, at staleTime 0", async () => {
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
    const { navigator, updates, runs } = paged({}, true)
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
