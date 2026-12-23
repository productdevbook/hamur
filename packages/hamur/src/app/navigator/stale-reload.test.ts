import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { createError } from "../error.ts"
import { FEATURE_CHUNKS } from "../features.ts"
import { redirect } from "../redirect.ts"
import type { LoaderContext } from "../loader.ts"
import type { LazyRoute } from "../routes.ts"
import { getCacheDropper } from "../data.ts"
import { setReroute } from "../../shared/reroute.ts"
import type { NavigationState, Navigator, NavigatorOptions } from "./index.ts"
import {
  assigned,
  bindNavigator,
  entry,
  flaky,
  hoverAnchor,
  install,
  loadPage,
  makeNavigator,
  page,
  pop,
  prefetchSetup,
  quiet,
  readPage,
  root,
  routesAnswer,
  scrolled,
  settle,
  shownData,
  testApp,
  uninstall,
  until,
  userScroll,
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
  setReroute(undefined)
})

interface Run {
  signal: AbortSignal
  answer(value: unknown): void
  fail(error: unknown): void
}

/** `/post` has a read each test answers itself, `/item/:id` one that takes its param, and the pages of `/shop` sit below a parent with one. */
const staleSetup = (options: Partial<NavigatorOptions> = {}) => visitSetup(options, "reads")

/** The same pages with a `load` instead; `heads` gives a route its `head`. */
const loadSetup = (options: Partial<NavigatorOptions> = {}) => visitSetup(options, "load")

function visitSetup(options: Partial<NavigatorOptions>, by: "reads" | "load") {
  const runs: Record<string, Run[]> = {
    post: [],
    item: [],
    shop: [],
    "shop-a": [],
    "shop-b": [],
    "shop-c": [],
    "shop-c-x": [],
    "shop-c-y": [],
  }
  const heads: Record<string, () => never> = {}
  const updates: Array<{ route: string; data: unknown; error?: unknown }> = []
  const states: NavigationState[] = []
  const asked = (name: string, signal: AbortSignal) =>
    new Promise((resolve, reject) => void runs[name]!.push({ signal, answer: resolve, fail: reject }))
  const loaded = (name: string, path: string, read?: (params: LoaderContext["params"]) => unknown): LazyRoute =>
    by === "reads"
      ? readPage(name, path, (_input, { signal }) => asked(name, signal))
      : {
          ...loadPage(name, path),
          sharedLoader: async () => ({
            get head() {
              return heads[name]
            },
            load: (context: LoaderContext) => {
              const { params, signal } = context as LoaderContext & { signal: AbortSignal }
              read?.(params)
              return asked(name, signal)
            },
          }),
        }
  const made = (navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("plain", "/plain"),
      page("login", "/login"),
      loaded("post", "/post"),
      loaded("item", "/item/:id", (params) => params.id),
      {
        ...loaded("shop", "/shop"),
        children: [
          loaded("shop-a", "/shop/a"),
          loaded("shop-b", "/shop/b"),
          {
            ...loaded("shop-c", "/shop/c"),
            children: [loaded("shop-c-x", "/shop/c/x"), loaded("shop-c-y", "/shop/c/y")],
          },
          {
            ...page("shop-broken", "/shop/broken"),
            error: async () => ({ default: "boundary" }),
            component: async () => ({
              default: "shop-broken",
              meta: {
                middleware: [
                  () => {
                    throw createError({ status: 500, message: "broken" })
                  },
                ],
              },
            }),
          },
        ],
      },
    ],
    errorPage: "E",
    baseURL: "/",
    payload: { route: "index", data: {}, state: {}, config: {}, serverRendered: true },
    adapter: {
      update: (ctx) =>
        void updates.push({
          route: ctx.route.name,
          data: shownData(ctx.payload),
          ...(ctx.payload.error ? { error: ctx.payload.error } : {}),
        }),
    },
    ...options,
  }))
  made.subscribe(() => states.push(made.get()))
  /** Shows `/post` with the data `old`, goes away and forgets the paints. */
  const visited = async () => {
    const first = made.navigate("/post")
    await until(() => runs.post!.length === 1)
    runs.post![0]!.answer("old")
    await first
    await made.navigate("/plain")
    updates.length = 0
    states.length = 0
  }
  const runOf = async (name: string, at: number) => {
    await until(() => runs[name]!.length > at)
    return runs[name]![at]!
  }
  return { runs, runOf, heads, updates, states, navigator: made, visited }
}

test("a second visit shows the kept value at once and reads the new one after the navigation, with no loading state, scroll or history entry of its own", async () => {
  const hooks: string[] = []
  const app = testApp()
  app.hooks!.hook("page:loading:start", () => void hooks.push("loading"))
  app.hooks!.hook("page:finish", (_route, info) => void hooks.push(String(info?.action)))
  const { runs, runOf, updates, states, navigator, visited } = staleSetup({ app })
  await visited()
  hooks.length = 0
  await navigator.navigate("/post")
  expect(updates).toEqual([{ route: "post", data: { post: "old" } }])
  const scrolls = scrolled.length
  const { hamurKey } = entry()
  const background = await runOf("post", 1)
  background.answer("new")
  await until(() => updates.length === 2)
  await settle()
  expect(updates[1]).toEqual({ route: "post", data: { post: "new" } })
  expect(states.filter((state) => state.state === "loading")).toHaveLength(1)
  expect(hooks).toEqual(["loading", "push"])
  expect(scrolled).toHaveLength(scrolls)
  expect(entry().hamurKey).toBe(hamurKey)
  expect(runs.post).toHaveLength(2)
})

test("a second visit of a page with a load shows the kept data at once and loads the new data after the navigation, with no loading state, scroll or history entry of its own", async () => {
  const hooks: string[] = []
  const app = testApp()
  app.hooks!.hook("page:loading:start", () => void hooks.push("loading"))
  app.hooks!.hook("page:finish", (_route, info) => void hooks.push(String(info?.action)))
  const { runs, runOf, updates, states, navigator, visited } = loadSetup({ app })
  await visited()
  hooks.length = 0
  await navigator.navigate("/post")
  expect(updates).toEqual([{ route: "post", data: { post: "old" } }])
  const scrolls = scrolled.length
  const { hamurKey } = entry()
  const background = await runOf("post", 1)
  expect(navigator.get()).toMatchObject({ state: "idle", revalidation: "loading" })
  background.answer("new")
  await until(() => updates.length === 2)
  await settle()
  expect(updates[1]).toEqual({ route: "post", data: { post: "new" } })
  expect(navigator.get().revalidation).toBeUndefined()
  expect(states.filter((state) => state.state === "loading")).toHaveLength(1)
  expect(hooks).toEqual(["loading", "push", "refresh"])
  expect(scrolled).toHaveLength(scrolls)
  expect(entry().hamurKey).toBe(hamurKey)
  expect(runs.post).toHaveLength(2)
})

describe("without the refresh code in the entry", () => {
  const LAZY = { features: { refresh: undefined } }
  const original = FEATURE_CHUNKS.refresh
  afterEach(() => {
    FEATURE_CHUNKS.refresh = original
  })

  test("the background load fetches it once the kept data is shown", async () => {
    const shown: number[] = []
    const { runOf, updates, navigator, visited } = loadSetup(LAZY)
    FEATURE_CHUNKS.refresh = (() => (shown.push(updates.length), original())) as typeof original
    await visited()
    expect(shown).toEqual([])
    await navigator.navigate("/post")
    ;(await runOf("post", 1)).answer("new")
    await until(() => updates.length === 2)
    expect(shown).toEqual([1])
    expect(updates.map((update) => update.data)).toEqual([{ post: "old" }, { post: "new" }])
  })

  test("a chunk that fails keeps the page and its data, and the next visit loads again", () =>
    quiet(async () => {
      const { runs, runOf, updates, navigator, visited } = loadSetup(LAZY)
      const failing = flaky(await original(), 2)
      FEATURE_CHUNKS.refresh = failing as typeof original
      await visited()
      await navigator.navigate("/post")
      await until(() => failing.calls === 2)
      await settle()
      expect(updates).toEqual([{ route: "post", data: { post: "old" } }])
      expect(navigator.currentRoute.path).toBe("/post")
      expect(navigator.get()).toMatchObject({ state: "idle" })
      expect(navigator.get().revalidation).toBeUndefined()
      expect(assigned).toEqual([])
      expect(runs.post).toHaveLength(1)
      await navigator.navigate("/plain")
      updates.length = 0
      await navigator.navigate("/post")
      ;(await runOf("post", 1)).answer("new")
      await until(() => updates.length === 2)
      expect(updates.map((update) => update.data)).toEqual([{ post: "old" }, { post: "new" }])
    }))
})

test('staleReload "blocking" keeps the page before until the load answers, and loads once', async () => {
  const { runs, runOf, updates, navigator, visited } = staleSetup({ data: { staleReload: "blocking" } })
  await visited()
  const again = navigator.navigate("/post")
  const run = await runOf("post", 1)
  await settle()
  expect(updates).toEqual([])
  run.answer("new")
  await again
  await settle()
  expect(updates).toEqual([{ route: "post", data: { post: "new" } }])
  expect(runs.post).toHaveLength(2)
})

describe("a prefetched answer and kept data that is old", () => {
  test("an answer that arrived is shown, and nothing loads after it", async () => {
    const { runs, runOf, updates, navigator, visited } = loadSetup()
    await visited()
    const prefetched = navigator.prefetch("/post")
    ;(await runOf("post", 1)).answer("prefetched")
    await prefetched
    await navigator.navigate("/post")
    await settle()
    expect(updates).toEqual([{ route: "post", data: { post: "prefetched" } }])
    expect(runs.post).toHaveLength(2)
  })

  test("a prefetch still on its way does not hold the kept data back, and its answer is the background load", async () => {
    const { runs, runOf, updates, navigator, visited } = loadSetup()
    await visited()
    void navigator.prefetch("/post")
    const prefetch = await runOf("post", 1)
    await navigator.navigate("/post")
    await settle()
    expect(updates).toEqual([{ route: "post", data: { post: "old" } }])
    expect(prefetch.signal.aborted).toBe(false)
    prefetch.answer("prefetched")
    await until(() => updates.length === 2)
    await settle()
    expect(updates[1]).toEqual({ route: "post", data: { post: "prefetched" } })
    expect(runs.post).toHaveLength(2)
  })

  test("a prefetch still on its way that fails is followed by a load", async () => {
    const { runOf, updates, navigator, visited } = loadSetup()
    await visited()
    const prefetched = navigator.prefetch("/post")
    const prefetch = await runOf("post", 1)
    await navigator.navigate("/post")
    await settle()
    await navigator.navigate("/plain")
    expect(prefetch.signal.aborted).toBe(true)
    prefetch.fail(prefetch.signal.reason)
    expect(await prefetched).toEqual({ type: "skipped" })
    updates.length = 0
    await navigator.navigate("/post")
    ;(await runOf("post", 2)).answer("new")
    await until(() => updates.length === 2)
    expect(updates.map((update) => update.data)).toEqual([{ post: "old" }, { post: "new" }])
  })

  test("a refresh(key) asked while the navigation runs leaves the prefetch's older answer out", async () => {
    let release = () => {}
    const { runOf, updates, navigator, visited } = loadSetup()
    await visited()
    void navigator.prefetch("/post")
    const prefetch = await runOf("post", 1)
    navigator.onNavigate(() => new Promise<void>((resolve) => (release = resolve)))
    const again = navigator.navigate("/post")
    await settle()
    void navigator.refresh("other")
    release()
    await again
    expect(prefetch.signal.aborted).toBe(true)
    ;(await runOf("post", 2)).answer("new")
    await until(() => updates.length === 2)
    expect(updates.map((update) => update.data)).toEqual([{ post: "old" }, { post: "new" }])
  })

  test("an answer that came before a drop during the background load's middleware is left out", async () => {
    let release: (() => void) | undefined
    const { runOf, updates, navigator, visited } = loadSetup({
      middleware: [
        {
          name: "slow",
          load: async () => ({
            default: () =>
              made.get().revalidation && !release ? new Promise<void>((resolve) => (release = resolve)) : undefined,
          }),
        },
      ],
    })
    const made: Navigator = navigator
    await visited()
    void navigator.prefetch("/post")
    const prefetch = await runOf("post", 1)
    await navigator.navigate("/post")
    await until(() => release !== undefined)
    prefetch.answer("prefetched")
    getCacheDropper()!()
    release!()
    ;(await runOf("post", 2)).answer("new")
    await until(() => updates.length === 2)
    expect(prefetch.signal.aborted).toBe(true)
    expect(updates.map((update) => update.data)).toEqual([{ post: "old" }, { post: "new" }])
  })

  test("a page that fails after it took a prefetch still on its way ends that request", () =>
    quiet(async () => {
      const { runOf, heads, updates, navigator, visited } = loadSetup()
      await visited()
      void navigator.prefetch("/post")
      const prefetch = await runOf("post", 1)
      heads.post = () => {
        throw createError({ status: 500, message: "head" })
      }
      await navigator.navigate("/post")
      expect(updates.at(-1)!.error).toMatchObject({ message: "head" })
      expect(prefetch.signal.aborted).toBe(true)
    }))

  test("an answer older than the kept data is dropped", async () => {
    let time = 1000
    const clock = spyOn(performance, "now").mockImplementation(() => time)
    try {
      const { runOf, updates, navigator } = loadSetup()
      const prefetched = navigator.prefetch("/item/1?from=list")
      ;(await runOf("item", 0)).answer("older")
      await prefetched
      time = 2000
      const first = navigator.navigate("/item/1?from=home")
      ;(await runOf("item", 1)).answer("kept")
      await first
      await navigator.navigate("/plain")
      updates.length = 0
      await navigator.navigate("/item/1?from=list")
      expect(updates).toEqual([{ route: "item", data: { item: "kept" } }])
      ;(await runOf("item", 2)).answer("new")
      await until(() => updates.length === 2)
      expect(updates[1]!.data).toEqual({ item: "new" })
    } finally {
      clock.mockRestore()
    }
  })

  /** Shows `/shop/a` at 0 s and `/shop/b` at 50 s, so at 80 s only the parent's data is past a `staleTime` of 60 s. */
  const shop = async (run: (setup: ReturnType<typeof loadSetup>) => Promise<void>) => {
    let time = 0
    const clock = spyOn(performance, "now").mockImplementation(() => time)
    try {
      const made = loadSetup({ data: { staleTime: 60_000 } })
      const { runOf, updates, navigator } = made
      const a = navigator.navigate("/shop/a")
      ;(await runOf("shop", 0)).answer("shop old")
      ;(await runOf("shop-a", 0)).answer("a")
      await a
      time = 50_000
      const b = navigator.navigate("/shop/b")
      ;(await runOf("shop-b", 0)).answer("b old")
      await b
      await navigator.navigate("/plain")
      time = 80_000
      updates.length = 0
      await run(made)
    } finally {
      clock.mockRestore()
    }
  }

  test("the routes below one whose data is old load in the background with it, so the next visit and back load nothing", () =>
    shop(async ({ runs, runOf, updates, navigator }) => {
      await navigator.navigate("/shop/b")
      expect(updates).toEqual([{ route: "shop-b", data: { shop: "shop old", "shop-b": "b old" } }])
      ;(await runOf("shop", 1)).answer("shop new")
      ;(await runOf("shop-b", 1)).answer("b new")
      await until(() => updates.length === 2)
      await settle()
      const data = { shop: "shop new", "shop-b": "b new" }
      expect(updates[1]!.data).toEqual(data)
      const shown = entry()
      await navigator.navigate("/plain")
      updates.length = 0
      pop("/shop/b", shown)
      await until(() => updates.length === 1)
      await settle()
      await navigator.navigate("/plain")
      await navigator.navigate("/shop/b")
      await settle()
      expect(updates.map((update) => update.data)).toEqual([data, {}, data])
      expect(runs.shop).toHaveLength(2)
      expect(runs["shop-b"]).toHaveLength(2)
    }))

  test("a route without data below one whose data is old loads with every route from that one down", async () => {
    let time = 0
    const clock = spyOn(performance, "now").mockImplementation(() => time)
    try {
      const { runOf, updates, navigator } = loadSetup({ data: { staleTime: 60_000 } })
      const a = navigator.navigate("/shop/a")
      ;(await runOf("shop", 0)).answer("shop old")
      ;(await runOf("shop-a", 0)).answer("a")
      await a
      time = 50_000
      const x = navigator.navigate("/shop/c/x")
      ;(await runOf("shop-c", 0)).answer("c old")
      ;(await runOf("shop-c-x", 0)).answer("x")
      await x
      await navigator.navigate("/plain")
      time = 80_000
      updates.length = 0
      const y = navigator.navigate("/shop/c/y")
      ;(await runOf("shop", 1)).answer("shop new")
      ;(await runOf("shop-c", 1)).answer("c new")
      ;(await runOf("shop-c-y", 0)).answer("y")
      await y
      expect(updates.map((update) => update.data)).toEqual([{ shop: "shop new", "shop-c": "c new", "shop-c-y": "y" }])
    } finally {
      clock.mockRestore()
    }
  })

  test("an answer for the whole page also wins when only its parent's data is old", () =>
    shop(async ({ runs, runOf, updates, navigator }) => {
      const prefetched = navigator.prefetch("/shop/b")
      ;(await runOf("shop", 1)).answer("shop prefetched")
      ;(await runOf("shop-b", 1)).answer("b prefetched")
      await prefetched
      await navigator.navigate("/shop/b")
      await settle()
      expect(updates).toEqual([{ route: "shop-b", data: { shop: "shop prefetched", "shop-b": "b prefetched" } }])
      expect(runs.shop).toHaveLength(2)
      expect(runs["shop-b"]).toHaveLength(2)
    }))
})

describe("what the background load answers", () => {
  test("a redirect is followed in place of the page", async () => {
    const { runOf, updates, navigator, visited } = staleSetup()
    await visited()
    await navigator.navigate("/post")
    const { hamurIndex } = entry()
    ;(await runOf("post", 1)).fail(redirect("/login"))
    await until(() => updates.length === 2)
    await settle()
    expect(updates.map((update) => update.route)).toEqual(["post", "login"])
    expect(location.href).toBe("http://localhost/login")
    expect(entry().hamurIndex).toBe(hamurIndex)
  })

  for (const status of [500, 404])
    test(`a ${status} shows its error page at the same URL`, () =>
      quiet(async () => {
        const { runOf, updates, navigator, visited } = loadSetup()
        await visited()
        await navigator.navigate("/post")
        ;(await runOf("post", 1)).fail(createError({ status, message: "gone" }))
        await until(() => updates.length === 2)
        expect(updates[1]!.error).toMatchObject({ status, message: "gone" })
        expect(location.href).toBe("http://localhost/post")
      }))

  test("a navigation started meanwhile cancels it, and its data is never painted", async () => {
    const { runOf, updates, navigator, visited } = staleSetup()
    await visited()
    await navigator.navigate("/post")
    const background = await runOf("post", 1)
    await navigator.navigate("/login")
    expect(background.signal.aborted).toBe(true)
    background.answer("late")
    await settle()
    expect(updates.map((update) => update.route)).toEqual(["post", "login"])
    expect(navigator.get()).toMatchObject({ state: "idle" })
    expect(navigator.get().revalidation).toBeUndefined()
  })
})

test("a page whose middleware fails shows its boundary under data loaded again, not under old data", () =>
  quiet(async () => {
    const { runOf, updates, navigator } = loadSetup()
    const first = navigator.navigate("/shop/a")
    ;(await runOf("shop", 0)).answer("shop old")
    ;(await runOf("shop-a", 0)).answer("a")
    await first
    await navigator.navigate("/plain")
    updates.length = 0
    const broken = navigator.navigate("/shop/broken")
    ;(await runOf("shop", 1)).answer("shop new")
    await broken
    expect(updates).toEqual([{ route: "shop-broken", data: { shop: "shop new" } }])
  }))

describe("a navigation an afterEach hook starts, its reroute still on its way", () => {
  const started = async (before?: (made: ReturnType<typeof loadSetup>) => Promise<void>) => {
    let release: (() => void) | undefined
    setReroute({
      input: (url) =>
        url.pathname === "/login"
          ? new Promise<undefined>((resolve) => (release = () => resolve(undefined)))
          : undefined,
    })
    const made = loadSetup()
    await made.visited()
    await before?.(made)
    let next: Promise<unknown> | undefined
    made.navigator.afterEach((to) => {
      if (to.name === "post") next ??= made.navigator.navigate("/login")
    })
    await made.navigator.navigate("/post")
    await until(() => release !== undefined)
    await settle()
    expect(made.runs.post).toHaveLength(1)
    return { ...made, release: release!, next: () => next }
  }

  test("is not ended by the background load", async () => {
    const { runs, updates, release, next } = await started()
    release()
    await next()
    await settle()
    expect(updates.map((update) => update.route)).toEqual(["post", "login"])
    expect(runs.post).toHaveLength(1)
  })

  test("is not ended by it either after a refresh(key) that matched nothing", async () => {
    const { updates, release, next } = await started(async ({ runOf, updates, navigator }) => {
      const item = navigator.navigate("/item/1")
      const run = await runOf("item", 0)
      void navigator.refresh("other")
      run.answer("item")
      await item
      await settle()
      updates.length = 0
    })
    release()
    await next()
    expect(updates.map((update) => update.route)).toEqual(["post", "login"])
  })

  test("is followed by the background load when it leaves the page on screen", async () => {
    const { runOf, updates, navigator, release, next } = await started()
    navigator.onBeforeNavigate((nav) => nav.cancel())
    release()
    await next()
    ;(await runOf("post", 1)).answer("new")
    await until(() => updates.length === 2)
    expect(updates.map((update) => update.data)).toEqual([{ post: "old" }, { post: "new" }])
  })
})

test("back shows the kept data and loads nothing", async () => {
  const { runs, updates, navigator } = staleSetup()
  const first = navigator.navigate("/post")
  await until(() => runs.post!.length === 1)
  runs.post![0]!.answer("old")
  await first
  const shown = entry()
  await navigator.navigate("/plain")
  updates.length = 0
  pop("/post", shown)
  await until(() => updates.length === 1)
  await settle()
  expect(updates).toEqual([{ route: "post", data: { post: "old" } }])
  expect(runs.post).toHaveLength(1)
})

test("the scroll position of a page shown from kept data is saved and restored on back", async () => {
  const { runOf, updates, navigator, visited } = staleSetup()
  await visited()
  await navigator.navigate("/post")
  ;(await runOf("post", 1)).answer("new")
  await until(() => updates.length === 2)
  await settle()
  await userScroll(300)
  const shown = entry()
  await navigator.navigate("/login")
  scrolled.length = 0
  pop("/post", shown)
  await until(() => scrolled.length > 0)
  expect(scrolled).toEqual([[0, 300]])
})

test("the visible links a navigation to kept data drops from the prefetch queue are observed again", async () => {
  const { observed, anchors, showAll, idle, cleanup } = prefetchSetup(undefined, {
    routes: [page("index", "/"), page("plain", "/plain"), page("post", "/blog/:slug", true)],
    fetch: async () => routesAnswer({ post: 1 }),
  })
  try {
    await navigator!.navigate("/blog/kept")
    await navigator!.navigate("/plain")
    showAll()
    idle.shift()!()
    const before = observed.length
    await navigator!.navigate("/blog/kept")
    await settle()
    expect(observed.length).toBeGreaterThan(before)
    expect(anchors).toContain(observed.at(-1) as never)
  } finally {
    cleanup()
  }
})

test("a hover whose answer arrived before the click sends the only request of the second visit", async () => {
  const { requests, hoverOn, cleanup } = prefetchSetup(undefined, {
    routes: [page("index", "/"), page("plain", "/plain"), page("post", "/blog/:slug", true)],
  })
  try {
    await navigator!.navigate("/blog/h")
    await navigator!.navigate("/plain")
    hoverOn(new hoverAnchor("/blog/h"))
    await until(() => requests.length === 2)
    await settle()
    await navigator!.navigate("/blog/h")
    await settle()
    expect(requests).toHaveLength(2)
  } finally {
    cleanup()
  }
})
