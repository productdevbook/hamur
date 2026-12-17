import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { navigatorReady, type Navigator, type NavigatorOptions } from "./index.ts"
import type { LazyRoute } from "../routes.ts"
import { FakeEl } from "../../../../../tests/utils/fake-element.ts"
import type { ResolvedRoute } from "../../adapter/types.ts"
import * as viewTransitions from "../view-transition.ts"
import { bindNavigator, entry, g, install, makeNavigator, page, pop, testApp, uninstall } from "./test-helpers.ts"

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

  async function popBack(animated: boolean) {
    const setup = transitionSetup()
    await navigator!.navigate("/plain")
    await until(() => setup.finished.length === 1)
    const plainEntry = entry()
    await navigator!.navigate("/")
    await until(() => setup.finished.length === 2)
    const before = setup.news.length
    pop("/plain", plainEntry, animated)
    return { ...setup, before }
  }

  test("a pop the browser animated runs no page transition", async () => {
    const { fakeRoot, news, finished, before } = await popBack(true)
    await until(() => news.length === before + 1 && navigator!.get().state === "idle")
    expect(fakeRoot.children.length).toBe(1)
    expect(news.at(-1)!.log).toEqual([])
    expect(finished).toHaveLength(2)
  })

  test("the same pop without the flag runs the page transition", async () => {
    const { fakeRoot, finished } = await popBack(false)
    await until(() => fakeRoot.children.length === 2)
    expect((fakeRoot.children[0] as FakeEl).classes.has("page-leave-active")).toBe(true)
    await until(() => finished.length === 3)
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
describe("view transitions", () => {
  const started: string[] = []
  const open = () => {
    started.length = 0
    const updates: string[] = []
    Object.assign(g.document as object, {
      documentElement: { dataset: {} },
      startViewTransition: (update: () => unknown) => {
        started.push("view")
        const done = Promise.resolve().then(update)
        return { ready: done, finished: done, updateCallbackDone: done, skipTransition() {} }
      },
    })
    navigator = makeNavigator({
      root: new FakeEl("root") as unknown as Element,
      routes: [page("index", "/"), page("plain", "/plain")],
      baseURL: "/",
      payload: {},
      viewTransition: true,
      features: { viewTransitions },
      adapter: { update: ({ route }) => void updates.push(route.name) },
    })
    return updates
  }
  const until = async (test: () => boolean) => {
    for (let tries = 0; tries < 500 && !test(); tries++) await Bun.sleep(1)
    expect(test()).toBe(true)
  }

  test("a pop the browser animated starts no view transition, the same pop without the flag starts one", async () => {
    for (const animated of [true, false]) {
      const updates = open()
      await navigator!.navigate("/plain")
      const plainEntry = entry()
      await navigator!.navigate("/")
      expect(started).toEqual(["view", "view"])
      const before = updates.length
      pop("/plain", plainEntry, animated)
      await until(() => updates.length === before + 1 && navigator!.get().state === "idle")
      expect(started).toHaveLength(animated ? 2 : 3)
      navigator!.destroy()
    }
  })
})
