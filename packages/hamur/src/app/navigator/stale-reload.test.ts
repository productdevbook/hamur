import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { redirect } from "../redirect.ts"
import { setReroute } from "../../shared/reroute.ts"
import type { NavigationState, Navigator, NavigatorOptions } from "./index.ts"
import {
  bindNavigator,
  entry,
  hoverAnchor,
  install,
  makeNavigator,
  page,
  pop,
  prefetchSetup,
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

/** `/post` has a read each test answers itself. */
function staleSetup(options: Partial<NavigatorOptions> = {}) {
  const runs: Run[] = []
  const updates: Array<{ route: string; data: unknown; error?: unknown }> = []
  const states: NavigationState[] = []
  const asked = (signal: AbortSignal) =>
    new Promise((resolve, reject) => void runs.push({ signal, answer: resolve, fail: reject }))
  const made = (navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("plain", "/plain"),
      page("login", "/login"),
      readPage("post", "/post", (_input, { signal }) => asked(signal)),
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
    await until(() => runs.length === 1)
    runs[0]!.answer("old")
    await first
    await made.navigate("/plain")
    updates.length = 0
    states.length = 0
  }
  const runOf = async (at: number) => {
    await until(() => runs.length > at)
    return runs[at]!
  }
  return { runs, runOf, updates, states, navigator: made, visited }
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
  const background = await runOf(1)
  background.answer("new")
  await until(() => updates.length === 2)
  await settle()
  expect(updates[1]).toEqual({ route: "post", data: { post: "new" } })
  expect(states.filter((state) => state.state === "loading")).toHaveLength(1)
  expect(hooks).toEqual(["loading", "push"])
  expect(scrolled).toHaveLength(scrolls)
  expect(entry().hamurKey).toBe(hamurKey)
  expect(runs).toHaveLength(2)
})

test('staleReload "blocking" keeps the page before until the read answers, and reads once', async () => {
  const { runs, runOf, updates, navigator, visited } = staleSetup({ data: { staleReload: "blocking" } })
  await visited()
  const again = navigator.navigate("/post")
  const run = await runOf(1)
  await settle()
  expect(updates).toEqual([])
  run.answer("new")
  await again
  await settle()
  expect(updates).toEqual([{ route: "post", data: { post: "new" } }])
  expect(runs).toHaveLength(2)
})

describe("what the background read answers", () => {
  test("a redirect is followed in place of the page", async () => {
    const { runOf, updates, navigator, visited } = staleSetup()
    await visited()
    await navigator.navigate("/post")
    const { hamurIndex } = entry()
    ;(await runOf(1)).fail(redirect("/login"))
    await until(() => updates.length === 2)
    await settle()
    expect(updates.map((update) => update.route)).toEqual(["post", "login"])
    expect(location.href).toBe("http://localhost/login")
    expect(entry().hamurIndex).toBe(hamurIndex)
  })

  test("a navigation started meanwhile cancels it, and its data is never painted", async () => {
    const { runOf, updates, navigator, visited } = staleSetup()
    await visited()
    await navigator.navigate("/post")
    const background = await runOf(1)
    await navigator.navigate("/login")
    expect(background.signal.aborted).toBe(true)
    background.answer("late")
    await settle()
    expect(updates.map((update) => update.route)).toEqual(["post", "login"])
    expect(navigator.get()).toMatchObject({ state: "idle" })
    expect(navigator.get().revalidation).toBeUndefined()
  })
})

test("back shows the kept data and reads nothing", async () => {
  const { runs, updates, navigator } = staleSetup()
  const first = navigator.navigate("/post")
  await until(() => runs.length === 1)
  runs[0]!.answer("old")
  await first
  const shown = entry()
  await navigator.navigate("/plain")
  updates.length = 0
  pop("/post", shown)
  await until(() => updates.length === 1)
  await settle()
  expect(updates).toEqual([{ route: "post", data: { post: "old" } }])
  expect(runs).toHaveLength(1)
})

test("the scroll position of a page shown from kept data is saved and restored on back", async () => {
  const { runOf, updates, navigator, visited } = staleSetup()
  await visited()
  await navigator.navigate("/post")
  ;(await runOf(1)).answer("new")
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
