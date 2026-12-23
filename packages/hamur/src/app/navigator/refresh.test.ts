import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { stringify } from "../../shared/serialize.ts"
import { createError } from "../error.ts"
import { automatically } from "../online.ts"
import { FEATURE_CHUNKS } from "../features.ts"
import type { Navigator, NavigatorOptions } from "./index.ts"
import { serverFunctionStub } from "../server-function-call.ts"
import { asyncDataKey } from "../async-data.ts"
import { param, read } from "../read.ts"
import type { LazyRoute } from "../routes.ts"
import { startPreviewMode, type DraftPage } from "../preview.ts"
import * as offlineRetryFeature from "../offline-retry.ts"
import {
  actionSetup,
  addTodo,
  answer,
  assigned,
  bindNavigator,
  dataOr,
  documentListeners,
  errorSetup,
  flaky,
  fnValue,
  hold,
  install,
  jsonResponse,
  loadPage,
  makeNavigator,
  page,
  pop,
  quiet,
  readPage,
  root,
  routesAnswer,
  settle,
  setup,
  shownData,
  stubFetch,
  testApp,
  uninstall,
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

test("under draft mode a script of the page paints it again with other values of its reads, with no request and no history entry; a visitor's page leaves no way to", async () => {
  const key = Symbol.for("hamur.draftPage")
  const shared = () => (globalThis as Record<symbol, unknown>)[key] as DraftPage | undefined
  try {
    const respond = dataOr(() => answer({ type: "success", status: 200 }))
    await actionSetup(respond).onTodos()
    expect(shared()).toBeUndefined()
    uninstall(navigator)
    install()
    const app = testApp()
    startPreviewMode(app, true)
    const { sent, updates, onTodos } = actionSetup(respond, {
      app,
      routes: [page("index", "/"), page("todos", "/todos", true)],
    })
    await onTodos()
    expect(shared()!.data()).toEqual({ todos: { page: { items: [] } } })
    const before = [location.href, history.state]
    const data = { todos: { page: { items: ["typed"] } } }
    await shared()!.show(data)
    expect([sent.length, updates.at(-1)?.path, updates.at(-1)?.data, shared()!.data()]).toEqual([
      0,
      "/todos",
      { todos: { items: ["typed"] } },
      data,
    ])
    expect([location.href, history.state]).toEqual(before)
    await navigator!.refresh()
    expect([sent.length, updates.at(-1)?.data]).toEqual([1, { todos: { items: [] } }])
  } finally {
    delete (globalThis as Record<symbol, unknown>)[key]
  }
})

test("what a draft page shows keeps the other reads of the level, a lazy one as the same promise", async () => {
  const key = Symbol.for("hamur.draftPage")
  const app = testApp()
  startPreviewMode(app, true)
  const later = Promise.resolve("later")
  const reads = { index: { post: { title: "Old" }, tags: ["a"], later }, "layout:default": { user: { id: 1 } } }
  let painted: unknown
  try {
    actionSetup(async () => routesAnswer({}), {
      app,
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
      payload: { route: "index", data: {}, reads, state: {}, config: {}, serverRendered: true },
      adapter: { update: ({ payload }) => void (painted = payload.reads) },
    })
    await settle()
    const shared = (globalThis as Record<symbol, unknown>)[key] as DraftPage
    await shared.show({ index: { post: { title: "New" } } })
    expect(painted).toEqual({ ...reads, index: { ...reads.index, post: { title: "New" } } })
    expect((painted as typeof reads).index.later).toBe(later)
    expect(reads.index.post).toEqual({ title: "Old" })
  } finally {
    delete (globalThis as Record<symbol, unknown>)[key]
  }
})

test("a refresh() asked while another is in flight, after its tick, sends the read of that one again and runs once more when it ends, so data a later mutation changed is read and the answer of before never shows", async () => {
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
  expect(sent).toHaveLength(3)
  expect(updates.map(({ data }) => data)).toEqual([{ todos: { items: ["after"] } }, { todos: { items: ["after"] } }])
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

  test("refresh() loads the refresh chunk once and runs the page's reads, as with the feature installed", () =>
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

  test("refresh(key) loads the chunk and sends no read of the page for a key nothing has", () =>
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

describe("a refresh and a navigation in one tick end in the same page, whenever their chunks arrive", () => {
  const refreshChunk = FEATURE_CHUNKS.refresh
  const engineChunk = FEATURE_CHUNKS.navigate
  afterEach(() => {
    FEATURE_CHUNKS.refresh = refreshChunk
    FEATURE_CHUNKS.navigate = engineChunk
  })

  /** `/shop/a` on screen with data of version 1, `/item` kept fresh; every read after `stock.version` changed answers the new one. With `load` each page has a `load` that depends on "stock" instead. */
  async function shopSetup(lazy: { refresh?: boolean; engine?: boolean; load?: boolean | undefined }) {
    const stock = {
      version: 1,
      hold: undefined as Promise<void> | undefined,
      onLoad: undefined as ((name: string) => void) | undefined,
    }
    const started: string[] = []
    const held = { refresh: Promise.withResolvers<void>(), engine: Promise.withResolvers<void>() }
    FEATURE_CHUNKS.refresh = (async () => (await held.refresh.promise, refreshChunk())) as typeof refreshChunk
    FEATURE_CHUNKS.navigate = (async () => (await held.engine.promise, engineChunk())) as typeof engineChunk
    const answer = async (name: string) => {
      started.push(name)
      stock.onLoad?.(name)
      const { version } = stock
      if (name === "shop-b") await stock.hold
      return version
    }
    const loaded = (name: string, path: string): LazyRoute =>
      lazy.load
        ? {
            ...loadPage(name, path),
            sharedLoader: async () => ({
              load: ({ depends }: { depends(...keys: string[]): void }) => (depends("stock"), answer(name)),
            }),
          }
        : readPage(name, path, () => answer(name))
    const updates: unknown[] = []
    if (lazy.engine) history.replaceState(null, "", "/shop/a")
    const made = (navigator = makeNavigator({
      root,
      routes: [
        page("index", "/"),
        loaded("item", "/item"),
        { ...loaded("shop", "/shop"), children: [loaded("shop-a", "/shop/a"), loaded("shop-b", "/shop/b")] },
      ],
      errorPage: "E",
      baseURL: "/",
      data: { staleTime: 60_000 },
      payload: lazy.engine
        ? {
            route: "shop-a",
            ...(lazy.load
              ? { data: { shop: 1, "shop-a": 1 }, deps: { shop: ["stock"], "shop-a": ["stock"] } }
              : { data: {}, reads: { shop: { page: 1 }, "shop-a": { page: 1 } } }),
            state: {},
            config: {},
            serverRendered: true,
          }
        : { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
      adapter: { update: (ctx) => void updates.push(shownData(ctx.payload)) },
      ...(lazy.engine
        ? {
            route: {
              name: "shop-a",
              path: "/shop/a",
              fullPath: "/shop/a",
              params: {},
              query: {},
              search: {},
              hash: "",
              meta: {},
              matched: [],
            },
          }
        : {}),
      features: { ...(lazy.refresh ? { refresh: undefined } : {}), ...(lazy.engine ? { navigate: undefined } : {}) },
    }))
    if (!lazy.engine) {
      await made.navigate("/item")
      await made.navigate("/shop/a")
      await settle()
    }
    started.length = 0
    updates.length = 0
    stock.version = 2
    return { navigator: made, stock, started, updates, held }
  }

  const CALLS: Array<[name: string, call: (navigator: Navigator) => Promise<void>, load?: true]> = [
    ["refresh()", (navigator) => navigator.refresh()],
    ["refresh(key)", (navigator) => navigator.refresh("stock"), true],
    ["an automatic refresh()", (navigator) => automatically(() => navigator.refresh())],
    ["an automatic refresh(key)", (navigator) => automatically(() => navigator.refresh("stock")), true],
  ]

  for (const [name, call, load] of CALLS) {
    for (const arrives of ["installed", "before the data", "after the page"] as const)
      test(`${name}, then a navigation that keeps a parent: the parent's data is new (${arrives})`, async () => {
        const { navigator, stock, updates, held } = await shopSetup({ refresh: arrives !== "installed", load })
        const data = Promise.withResolvers<void>()
        stock.hold = data.promise
        const refreshed = call(navigator)
        const navigated = navigator.navigate("/shop/b")
        await settle()
        if (arrives === "before the data") held.refresh.resolve()
        await settle()
        data.resolve()
        expect(await navigated).toBeUndefined()
        held.refresh.resolve()
        await refreshed
        await settle()
        expect(navigator.currentRoute.path).toBe("/shop/b")
        expect(updates.at(-1)).toEqual({ shop: 2, "shop-b": 2 })
        expect(navigator.get().state).toBe("idle")
        expect(navigator.get().revalidation).toBeUndefined()
      })

    for (const lazy of [false, true])
      test(`${name}, then a navigation to a page with fresh kept data loads that page again (${lazy ? "held back" : "installed"})`, async () => {
        const { navigator, started, updates, held } = await shopSetup({ refresh: lazy, load })
        const refreshed = call(navigator)
        await navigator.navigate("/item")
        held.refresh.resolve()
        await refreshed
        await settle()
        expect(updates.at(-1)).toEqual({ item: 2 })
        expect(started.filter((route) => route === "item")).toHaveLength(1)
      })

    for (const order of ["installed", "refresh first", "navigation first"] as const)
      for (const first of ["refresh", "navigation"] as const)
        test(`${name} ${first === "refresh" ? "before" : "after"} a navigation that waits for its own chunk does not end it (${order})`, async () => {
          const { navigator, updates, held } = await shopSetup({ refresh: order !== "installed", engine: true, load })
          let navigated: ReturnType<Navigator["navigate"]>
          let refreshed: Promise<void>
          if (first === "refresh") {
            refreshed = call(navigator)
            navigated = navigator.navigate("/shop/b")
          } else {
            navigated = navigator.navigate("/shop/b")
            refreshed = call(navigator)
          }
          const releases = [held.refresh.resolve, held.engine.resolve]
          if (order === "navigation first") releases.reverse()
          for (const release of releases) {
            release()
            await settle()
          }
          expect(await navigated).toBeUndefined()
          await refreshed
          await settle()
          expect(navigator.currentRoute.path).toBe("/shop/b")
          expect(updates.at(-1)).toEqual({ shop: 2, "shop-b": 2 })
        })
  }

  for (const [name, call, load] of CALLS)
    for (const lazy of [false, true])
      test(`${name} does not end a later navigation a blocker holds (${lazy ? "held back" : "installed"})`, async () => {
        const { navigator, updates, held } = await shopSetup({ refresh: lazy, load })
        const answer = Promise.withResolvers<void>()
        navigator.block(() => answer.promise.then(() => false))
        const refreshed = call(navigator)
        const navigated = navigator.navigate("/shop/b")
        await settle()
        held.refresh.resolve()
        await settle()
        answer.resolve()
        expect(await navigated).toBeUndefined()
        await refreshed
        await settle()
        expect(navigator.currentRoute.path).toBe("/shop/b")
        expect(updates.at(-1)).toEqual({ shop: 2, "shop-b": 2 })
      })

  const STAYS: Array<[string, (navigator: Navigator) => Promise<unknown>]> = [
    ["a hash navigation", (navigator) => navigator.navigate("/shop/a#b")],
    ["a shallow navigation", (navigator) => navigator.navigate("/shop/a?x=1", { shallow: true })],
    [
      "a blocked navigation",
      async (navigator) => {
        const stop = navigator.block(() => Bun.sleep(5).then(() => true))
        await navigator.navigate("/shop/b")
        stop()
      },
    ],
    [
      "a cancelled navigation",
      async (navigator) => {
        const stop = navigator.onBeforeNavigate((navigation) => navigation.cancel())
        await navigator.navigate("/shop/b")
        stop()
      },
    ],
  ]
  for (const [name, leave] of STAYS)
    for (const call of [CALLS[0]!, CALLS[2]!])
      for (const first of ["refresh", "navigation"] as const)
        for (const held of ["nothing", "refresh", "engine", "both"] as const)
          test(`${call[0]} ${first === "refresh" ? "before" : "after"} ${name} loads the page on screen once (${held} held back)`, async () => {
            const chunks = {
              refresh: held === "refresh" || held === "both",
              engine: held === "engine" || held === "both",
            }
            const setup = await shopSetup(chunks)
            const { navigator, started, updates } = setup
            let refreshed: Promise<void>
            let navigated: Promise<unknown>
            if (first === "refresh") {
              refreshed = call[1](navigator)
              navigated = leave(navigator)
            } else {
              navigated = leave(navigator)
              refreshed = call[1](navigator)
            }
            setup.held.engine.resolve()
            await navigated
            setup.held.refresh.resolve()
            await refreshed
            await Bun.sleep(20)
            await settle()
            expect(navigator.currentRoute.path).toBe("/shop/a")
            expect(updates.at(-1)).toEqual({ shop: 2, "shop-a": 2 })
            expect(started.filter((route) => route === "shop-a").length).toBeLessThanOrEqual(
              first === "refresh" ? 2 : 1,
            )
            expect(navigator.get()).toMatchObject({ state: "idle" })
            expect(navigator.get().revalidation).toBeUndefined()
            started.length = 0
            await navigator.navigate("/shop/b")
            await settle()
            expect(started).toEqual(["shop-b"])
          })

  for (const [name, call, load] of CALLS)
    for (const lazy of [false, true])
      test(`${name} whose routes a navigation loaded loads them once (${lazy ? "held back" : "installed"})`, async () => {
        const { navigator, started, updates, held } = await shopSetup({ refresh: lazy, load })
        const refreshed = call(navigator)
        await navigator.navigate("/shop/b")
        started.length = lazy ? started.length : 0
        held.refresh.resolve()
        await refreshed
        await settle()
        expect(updates.at(-1)).toEqual({ shop: 2, "shop-b": 2 })
        expect(started).toEqual(lazy ? ["shop", "shop-b"] : [])
      })

  for (const lazy of [false, true])
    test(`a guard that awaits refresh() and refuses the navigation ends (${lazy ? "held back" : "installed"})`, async () => {
      const { navigator, held } = await shopSetup({ refresh: lazy })
      navigator.beforeEach(async () => {
        await navigator.refresh()
        return false
      })
      held.refresh.resolve()
      expect(await navigator.navigate("/shop/b")).toEqual({ type: "cancelled" })
      await settle()
      expect(navigator.currentRoute.path).toBe("/shop/a")
      expect(navigator.get().state).toBe("idle")
    })

  for (const [name, go] of [
    ["a navigation a blocker refuses", (navigator) => navigator.navigate("/item")],
    ["a hash navigation", (navigator, run) => navigator.navigate(`/shop/a#${run}`)],
    ["a shallow navigation", (navigator, run) => navigator.navigate(`/shop/a?x=${run}`, { shallow: true })],
  ] as Array<[string, (navigator: Navigator, run: number) => Promise<unknown>]>)
    test(`a read that starts ${name} on every run is run again once for each refresh()`, async () => {
      const { navigator, stock, started } = await shopSetup({})
      let asked = 0
      const stop = navigator.block(() => (asked++, Promise.resolve(true)))
      let runs = 0
      stock.onLoad = (route) => {
        if (route === "shop" && ++runs < 20) void go(navigator, runs)
      }
      for (const total of [2, 4]) {
        await navigator.refresh()
        await Bun.sleep(50)
        expect(started.filter((route) => route === "shop")).toHaveLength(total)
        expect(asked).toBeLessThanOrEqual(total)
        expect(navigator.get()).toMatchObject({ state: "idle" })
        expect(navigator.get().revalidation).toBeUndefined()
      }
      stop()
      stock.onLoad = undefined
      started.length = 0
      await navigator.navigate("/shop/b")
      expect(started).toEqual(["shop", "shop-b"])
    })

  test("refresh() calls made while the chunk loads are one run", async () => {
    const { navigator, started, updates, held } = await shopSetup({ refresh: true })
    const calls = [navigator.refresh()]
    await settle()
    calls.push(navigator.refresh(), navigator.refresh())
    held.refresh.resolve()
    await Promise.all(calls)
    expect(updates.at(-1)).toEqual({ shop: 2, "shop-a": 2 })
    expect(started).toEqual(["shop", "shop-a"])
    await navigator.navigate("/shop/b")
    expect(started).toEqual(["shop", "shop-a", "shop-b"])
  })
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
] as const)(
  "%s that aborts a refresh() is followed by its run, which clears the revalidation state",
  async (_name, interrupt) => {
    const { sent, navigator } = actionSetup((request) =>
      sent.length === 2 ? hold(request.signal) : routesAnswer({ todos: {} }),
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
    expect(sent.slice(1).map(({ signal }) => signal.aborted)).toEqual([true, false])
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  },
)

let hashEntry: unknown

const gate = () => {
  let release!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => (release = resolve))
  return { promise, release }
}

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

/** Page `a` with a `load` on screen; `control.offline` makes the next data requests reject as `fetch` does with no network. */
function focusSetup(options: { data?: NavigatorOptions["data"]; offlineRetry?: boolean } = {}) {
  const sent: string[] = []
  const updates: string[] = []
  const control = { offline: 0, hold: undefined as Promise<void> | undefined }
  history.replaceState(null, "", "/a")
  navigator = makeNavigator({
    root,
    routes: [loadPage("a", "/a"), loadPage("b", "/b")],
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

  test("refresh() of a page with no reads renders it again between page:start and page:finish, with no data request", async () => {
    const { sent, app, updates } = noLoaderSetup()
    const hooks: string[] = []
    app.hooks.hook("page:start", (_route, info) => void hooks.push(`start ${info?.action}`))
    app.hooks.hook("page:finish", (_route, info) => void hooks.push(`finish ${info?.action}`))
    await navigator!.refresh()
    expect([sent.length, updates, hooks]).toEqual([0, ["/plain"], ["start refresh", "finish refresh"]])
    await navigator!.refresh("k")
    expect(updates).toEqual(["/plain"])
  })

  test("no target: the reads commit, then every live entry refreshes", async () => {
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

  test("a page with no reads sends no data request and refreshes every live entry", async () => {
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
      routes: [loadPage("a", "/a")],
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

const getPost = serverFunctionStub<{ id: string }, string>("1123456789abcdef", {
  method: "GET",
  url: "/_hamur/fn/1123456789abcdef",
})

const fnReads = (reads: Array<[string, unknown]>) =>
  new Response(stringify({ value: "ok", reads }), {
    headers: { "content-type": "application/json", "x-hamur-fn": "value" },
  })

test("the refresh after a mutation takes the primed values for a read of the page and a live entry; a navigation drops what is left", async () => {
  const routes = [
    {
      ...page("post", "/post/:id"),
      component: async () => ({ default: "post", reads: { page: read(getPost, { id: param("id") }) } }),
      reads: { page: { h: "1123456789abcdef", i: { id: { "~p": "id" } }, code: true as const } },
    },
    page("other", "/other", false),
  ]
  const { updates, app, navigator } = actionSetup(
    dataOr(() => answer({ type: "success", status: 200 })),
    { routes },
  )
  let entry: unknown
  app.asyncData!.onRefresh("k", async () => void (entry = await getPost({ id: "2" })))
  const calls = stubFetch(({ url }) =>
    url.startsWith("/_hamur/fn/1123")
      ? fnValue("server")
      : fnReads([
          [asyncDataKey(getPost, { id: "1" }), "primed one"],
          [asyncDataKey(getPost, { id: "2" }), "primed two"],
          [asyncDataKey(getPost, { id: "3" }), "unread"],
        ]),
  )
  await navigator.navigate("/post/1")
  expect(calls).toHaveLength(1)
  calls.length = 0
  updates.length = 0

  await addTodo("x")
  await navigator.refresh()
  expect(calls.map((call) => call.url)).toEqual(["/_hamur/fn/0123456789abcdef"])
  expect([updates.at(-1)?.data, entry]).toEqual([{ post: "primed one" }, "primed two"])

  await navigator.navigate("/other")
  calls.length = 0
  expect(await getPost({ id: "3" })).toBe("server")
  expect(calls).toHaveLength(1)
})
