import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { Navigator, NavigatorOptions } from "./index.ts"
import type { LazyRoute } from "../routes.ts"
import type { ScrollAction } from "../scroll.ts"
import { hashHistory } from "../history.ts"
import {
  assigned,
  bindNavigator,
  container,
  entry,
  fakeForm,
  goes,
  install,
  makeNavigator,
  page,
  pop,
  root,
  routes,
  scrollBehaviors,
  scrolled,
  submitForm,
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
      scrolled.length = 0
      await navigator.navigate("/plain")
      expect(scrolled).toEqual(scrollKey === "path" ? [[0, 300]] : [[0, 0]])
      scrolled.length = 0
      await navigator.navigate("/login#part")
      expect(scrolled).toEqual([[0, 0]])
    })
  }

  test("containers are saved with the entry and restored on back, and written to sessionStorage on pagehide", async () => {
    const nav = container("nav")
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
    for (const fn of windowListeners.get("pagehide") ?? []) fn({} as never)
    const stored = JSON.parse(sessionStorage.getItem("hamur:scroll")!) as Array<[string, { containers: object }]>
    expect(stored.find(([slot]) => slot === entry().hamurKey)![1].containers).toEqual({ nav: { x: 0, y: 123 } })
    expect(history.state).not.toHaveProperty("hamurScroll")
  })

  test("a reload restores the containers once the app is mounted, and a container that is gone is skipped", async () => {
    const nav = container("nav")
    ;(document as unknown as { querySelectorAll: unknown }).querySelectorAll = () => [nav]
    open(routes)
    nav.scrollTop = 250
    for (const fn of windowListeners.get("pagehide") ?? []) fn({} as never)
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

describe("a position and the top scroll instantly, under scroll-behavior: smooth too", () => {
  const open = (options: Partial<NavigatorOptions> = {}) =>
    (navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update() {} },
      ...options,
    }))
  const scrollOf = (action: ScrollAction): Partial<NavigatorOptions> => ({ scrollBehavior: () => action })

  test("the default rule goes to the top and back to the saved position with behavior instant", async () => {
    const navigator = open()
    await navigator.navigate("/plain")
    const plainEntry = entry()
    await userScroll(300)
    await navigator.navigate("/login")
    expect(scrolled).toEqual([
      [0, 0],
      [0, 0],
    ])
    expect(scrollBehaviors).toEqual(["instant", "instant"])
    pop("/plain", plainEntry)
    await until(() => scrolled.length === 3 && navigator.get().state === "idle")
    expect(scrolled[2]).toEqual([0, 300])
    expect(scrollBehaviors[2]).toBe("instant")
  })

  test("a scrollBehavior answer without a behavior is instant, with one it is used as it is", async () => {
    const navigator = open({
      scrollBehavior: (to) =>
        to.path === "/plain"
          ? { type: "position", x: 0, y: 40 }
          : to.path === "/login"
            ? { type: "top", behavior: "smooth" }
            : { type: "top" },
    })
    await navigator.navigate("/plain")
    await navigator.navigate("/login")
    await navigator.navigate("/")
    expect(scrolled).toEqual([
      [0, 40],
      [0, 0],
      [0, 0],
    ])
    expect(scrollBehaviors).toEqual(["instant", "smooth", "instant"])
  })

  test("the containers of a position and a top action's container scroll instantly, or as scrollBehavior says", async () => {
    const pane = container("pane", 10)
    ;(document as unknown as { querySelectorAll: unknown }).querySelectorAll = () => [pane]
    const navigator = open({
      scrollBehavior: (to) =>
        to.path === "/plain"
          ? { type: "position", x: 0, y: 0, containers: { pane: { x: 0, y: 40 } } }
          : to.path === "/login"
            ? { type: "top", container: "pane" }
            : { type: "top", container: "pane", behavior: "smooth" },
    })
    await navigator.navigate("/plain")
    await navigator.navigate("/login")
    await navigator.navigate("/")
    expect(pane.behaviors).toEqual(["instant", "instant", "smooth"])
  })

  test("a #hash target is scrollIntoView() without a behavior, unless scrollBehavior gave one", async () => {
    const calls: unknown[][] = []
    ;(document as unknown as { getElementById: unknown }).getElementById = (id: string) =>
      id === "part" ? { scrollIntoView: (...args: unknown[]) => void calls.push(args) } : null
    const navigator = open()
    await navigator.navigate("/login#part")
    expect(calls).toEqual([[]])
    expect(scrolled).toEqual([])
    navigator.destroy()
    calls.length = 0
    const smooth = open(scrollOf({ type: "hash", id: "part", behavior: "smooth" }))
    await smooth.navigate("/plain")
    expect(calls).toEqual([[{ behavior: "smooth" }]])
  })
})

describe("a #hash that names no element", () => {
  const open = () =>
    (navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update() {} },
    }))
  const settle = async (y: number, url: string) => {
    const navigator = open()
    await navigator.navigate("/plain")
    await userScroll(y)
    scrolled.length = 0
    await navigator.navigate(url)
    return navigator
  }

  test("on the page on screen it does not scroll", async () => {
    await settle(500, "/plain#nope")
    expect(scrolled).toEqual([])
    expect(scrollY).toBe(500)
  })

  test("an empty fragment and top in any ASCII case go to the top when no element has that id", async () => {
    for (const hash of ["#", "#top", "#TOP", "#Top"]) {
      navigator?.destroy()
      await settle(500, `/plain${hash}`)
      expect(scrolled.at(-1)).toEqual([0, 0])
    }
  })

  test("an element with the id top wins over the top", async () => {
    const calls: unknown[][] = []
    ;(document as unknown as { getElementById: unknown }).getElementById = (id: string) =>
      id === "top" ? { scrollIntoView: (...args: unknown[]) => void calls.push(args) } : null
    await settle(500, "/plain#top")
    expect(calls).toEqual([[]])
    expect(scrolled).toEqual([])
  })

  test("an element found by name is the target", async () => {
    const calls: unknown[][] = []
    ;(document as unknown as { getElementsByName: unknown }).getElementsByName = (name: string) =>
      name === "part" ? [{ scrollIntoView: (...args: unknown[]) => void calls.push(args) }] : []
    await settle(500, "/plain#part")
    expect(calls).toEqual([[]])
  })

  test("on another page it goes to the top", async () => {
    await settle(500, "/login#nope")
    expect(scrolled.at(-1)).toEqual([0, 0])
  })

  test("a scrollBehavior hash action with no element on the page on screen does not scroll either", async () => {
    navigator = makeNavigator({
      root,
      routes,
      baseURL: "/",
      payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update() {} },
      scrollBehavior: (to) => ({ type: "hash", id: to.hash.slice(1) }),
    })
    await navigator.navigate("/plain")
    await userScroll(500)
    scrolled.length = 0
    await navigator.navigate("/plain#nope")
    expect(scrolled).toEqual([])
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
  submitForm(fakeForm({ action: "#/plain" }, [["q", "x"]]))
  await until(() => paths.length === 3)
  expect(href).toBe("file:///site/index.html#/plain?q=x")
})
