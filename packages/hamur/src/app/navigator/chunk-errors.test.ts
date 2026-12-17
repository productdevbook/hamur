import { afterEach, beforeEach, expect, test } from "bun:test"
import type { HamurError } from "../error.ts"
import { CHUNK_FAILED_MESSAGE, setChunkErrors, type ChunkErrorInfo } from "../chunk.ts"
import { FEATURE_CHUNKS } from "../features.ts"
import type { Navigator } from "./index.ts"
import {
  assigned,
  bindNavigator,
  flaky,
  install,
  makeNavigator,
  page,
  pop,
  quiet,
  root,
  seedStamp,
  stamp,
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

interface ChunkSetup {
  component?: () => Promise<{ default?: unknown }>
  layout?: () => Promise<{ default?: unknown }>
  appRoot?: () => Promise<{ default?: unknown }>
  errorPage?: unknown
  onChunkError?: (info: ChunkErrorInfo) => void | Promise<void>
}

function chunkSetup({ component, layout, appRoot, errorPage, onChunkError }: ChunkSetup) {
  const updates: Array<{ route: string; status?: number }> = []
  const chunkErrors: ChunkErrorInfo[] = []
  const appErrors: HamurError[] = []
  const app = testApp()
  app.hooks!.hook("app:chunkError", async (info) => {
    chunkErrors.push(info)
    await onChunkError?.(info)
  })
  app.hooks!.hook("app:error", (error) => void appErrors.push(error))
  navigator = makeNavigator({
    root,
    routes: [
      page("index", "/"),
      page("plain", "/plain"),
      { ...page("about", "/about"), ...(component ? { component } : {}) },
    ],
    ...(layout ? { layouts: { default: layout } } : {}),
    ...(appRoot ? { appRoot } : {}),
    errorPage,
    baseURL: "/",
    payload: {},
    app,
    adapter: {
      update: (ctx) =>
        void updates.push({ route: ctx.route.name, ...(ctx.tree.error ? { status: ctx.tree.error.status } : {}) }),
    },
  })
  return { updates, chunkErrors, appErrors, navigator }
}

test("a page chunk that fails once is loaded again and the page renders, with no hook, no full load and no stamp", async () => {
  const component = flaky({ default: "about" }, 1)
  const { updates, chunkErrors, navigator } = chunkSetup({ component })
  await navigator.navigate("/about")
  expect(component.calls).toBe(2)
  expect(updates).toEqual([{ route: "about" }])
  expect(chunkErrors).toEqual([])
  expect(assigned).toEqual([])
  expect(stamp()).toBeUndefined()
})

for (const [label, options] of [
  ["page", (load: () => Promise<{ default: unknown }>) => ({ component: load })],
  ["layout", (load: () => Promise<{ default: unknown }>) => ({ layout: load })],
  ["app-root", (load: () => Promise<{ default: unknown }>) => ({ appRoot: load })],
] as const) {
  test(`a ${label} chunk that fails twice calls app:chunkError once, then app:error and a full load, with the stamp written`, () =>
    quiet(async () => {
      const load = flaky({ default: "X" }, 2)
      const { updates, chunkErrors, appErrors, navigator } = chunkSetup({ ...options(load), errorPage: "E" })
      await navigator.navigate("/about")
      expect(load.calls).toBe(2)
      expect(chunkErrors.map(({ stage, reload, url }) => ({ stage, reload, url }))).toEqual([
        { stage: "navigation", reload: true, url: "http://localhost/about" },
      ])
      expect(chunkErrors[0]!.error.message).toContain("Failed to fetch dynamically imported module")
      expect(appErrors).toHaveLength(1)
      expect(assigned).toEqual(["http://localhost/about"])
      expect(updates).toEqual([])
      expect(JSON.parse(stamp()!)).toMatchObject({ url: "http://localhost/about" })
      expect(navigator.get()).toEqual({ state: "idle", pending: false })
    }))
}

test("a feature chunk a page asks for that fails twice calls app:chunkError once, then app:error and a full load, as a route chunk does", () =>
  quiet(async () => {
    const original = FEATURE_CHUNKS.transitions
    const load = flaky(undefined as never, 2)
    FEATURE_CHUNKS.transitions = load as unknown as typeof original
    try {
      const { updates, chunkErrors, appErrors, navigator } = chunkSetup({
        component: async () => ({ default: "about", meta: { pageTransition: { name: "slide" } } }),
        errorPage: "E",
      })
      await navigator.navigate("/about")
      expect(load.calls).toBe(2)
      expect(chunkErrors.map(({ stage, reload, url }) => ({ stage, reload, url }))).toEqual([
        { stage: "navigation", reload: true, url: "http://localhost/about" },
      ])
      expect(chunkErrors[0]!.error.message).toContain("Failed to fetch dynamically imported module")
      expect(appErrors).toHaveLength(1)
      expect(assigned).toEqual(["http://localhost/about"])
      expect(updates).toEqual([])
      expect(JSON.parse(stamp()!)).toMatchObject({ url: "http://localhost/about" })
    } finally {
      FEATURE_CHUNKS.transitions = original
    }
  }))

test("with the stamp for the URL, a feature chunk that fails twice shows the 503 error page with CHUNK_FAILED_MESSAGE", () =>
  quiet(async () => {
    const original = FEATURE_CHUNKS.viewTransitions
    FEATURE_CHUNKS.viewTransitions = flaky(undefined as never, 2) as unknown as typeof original
    try {
      seedStamp("http://localhost/about")
      const { updates, chunkErrors, appErrors, navigator } = chunkSetup({
        component: async () => ({ default: "about", meta: { viewTransition: true } }),
        errorPage: "E",
      })
      await navigator.navigate("/about")
      expect(chunkErrors.map(({ stage, reload }) => ({ stage, reload }))).toEqual([
        { stage: "navigation", reload: false },
      ])
      expect(assigned).toEqual([])
      expect(updates).toEqual([{ route: "error", status: 503 }])
      expect(appErrors.map((error) => [error.status, error.message])).toEqual([[503, CHUNK_FAILED_MESSAGE]])
    } finally {
      FEATURE_CHUNKS.viewTransitions = original
    }
  }))

test('app.chunkErrors "reload-immediate" handles a chunk error of a navigation as "reload" does', () =>
  quiet(async () => {
    setChunkErrors("reload-immediate")
    try {
      const { chunkErrors, navigator } = chunkSetup({ component: flaky({ default: "about" }, 2), errorPage: "E" })
      await navigator.navigate("/about")
      expect(chunkErrors.map(({ stage, reload }) => ({ stage, reload }))).toEqual([
        { stage: "navigation", reload: true },
      ])
      expect(assigned).toEqual(["http://localhost/about"])
    } finally {
      setChunkErrors("reload")
    }
  }))

test('app.chunkErrors "manual" calls app:chunkError with reload false, writes no stamp, loads no document and shows the 503 error page', () =>
  quiet(async () => {
    setChunkErrors("manual")
    try {
      const { updates, chunkErrors, appErrors, navigator } = chunkSetup({
        component: flaky({ default: "about" }, 2),
        errorPage: "E",
      })
      await navigator.navigate("/about")
      expect(chunkErrors.map(({ stage, reload }) => ({ stage, reload }))).toEqual([
        { stage: "navigation", reload: false },
      ])
      expect(assigned).toEqual([])
      expect(stamp()).toBeUndefined()
      expect(updates).toEqual([{ route: "error", status: 503 }])
      expect(appErrors.map((error) => error.status)).toEqual([503])
    } finally {
      setChunkErrors("reload")
    }
  }))

test("a page chunk that fails twice on popstate reloads", () =>
  quiet(async () => {
    const component = flaky({ default: "about" }, 2)
    const { chunkErrors } = chunkSetup({ component })
    pop("/about", { hamurKey: "k", hamurIndex: 1 })
    await until(() => assigned.length > 0)
    expect(assigned).toEqual(["reload"])
    expect(chunkErrors.map(({ reload }) => reload)).toEqual([true])
  }))

test("with the stamp for the URL, the error page shows 503 at the committed target URL and nothing is loaded", () =>
  quiet(async () => {
    seedStamp("http://localhost/about")
    const component = flaky({ default: "about" }, 2)
    const { updates, chunkErrors, appErrors, navigator } = chunkSetup({ component, errorPage: "E" })
    await navigator.navigate("/about#part")
    expect(chunkErrors.map(({ stage, reload, url }) => ({ stage, reload, url }))).toEqual([
      { stage: "navigation", reload: false, url: "http://localhost/about#part" },
    ])
    expect(assigned).toEqual([])
    expect(updates).toEqual([{ route: "error", status: 503 }])
    expect(appErrors.map((error) => [error.status, error.message])).toEqual([
      [503, "A part of the app failed to load. Reload the page to try again."],
    ])
    expect(location.href).toBe("http://localhost/about#part")
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("with the stamp and no error page, the navigation stops idle on the same URL, calling app:error once", () =>
  quiet(async () => {
    seedStamp("http://localhost/about")
    const { updates, chunkErrors, appErrors, navigator } = chunkSetup({ component: flaky({ default: "about" }, 2) })
    await navigator.navigate("/about")
    expect(chunkErrors.map(({ reload }) => reload)).toEqual([false])
    expect(appErrors).toHaveLength(1)
    expect(assigned).toEqual([])
    expect(updates).toEqual([])
    expect(location.href).toBe("http://localhost/")
    expect(navigator.get()).toEqual({ state: "idle", pending: false })
  }))

test("a newer navigation during the retry leaves the older one without hook or full load", () =>
  quiet(async () => {
    const component = flaky({ default: "about" }, 2)
    const { updates, chunkErrors, navigator } = chunkSetup({ component })
    const first = navigator.navigate("/about")
    await until(() => component.calls >= 1)
    await navigator.navigate("/plain")
    await first
    expect(component.calls).toBe(2)
    expect(chunkErrors).toEqual([])
    expect(assigned).toEqual([])
    expect(updates).toEqual([{ route: "plain" }])
  }))

test("a newer navigation during app:chunkError leaves the older one without a full load", () =>
  quiet(async () => {
    let nav: Navigator | undefined
    const { updates, chunkErrors, appErrors, navigator } = chunkSetup({
      component: flaky({ default: "about" }, 2),
      onChunkError: async () => void (await nav!.navigate("/plain")),
    })
    nav = navigator
    await navigator.navigate("/about")
    expect(chunkErrors).toHaveLength(1)
    expect(appErrors).toEqual([])
    expect(assigned).toEqual([])
    expect(updates).toEqual([{ route: "plain" }])
  }))

test("a failed prefetch neither retries nor calls the hook nor writes a stamp", async () => {
  const component = flaky({ default: "about" }, 2)
  const { chunkErrors, navigator } = chunkSetup({ component })
  await navigator.prefetch("/about")
  expect(component.calls).toBe(1)
  expect(chunkErrors).toEqual([])
  expect(stamp()).toBeUndefined()
  expect(assigned).toEqual([])
})

test("a page module that throws while it evaluates is not retried and keeps its full load", () =>
  quiet(async () => {
    const component = flaky({ default: "about" }, 2, () => new TypeError("x is not a function"))
    const { chunkErrors, appErrors, navigator } = chunkSetup({ component, errorPage: "E" })
    await navigator.navigate("/about")
    expect(component.calls).toBe(1)
    expect(chunkErrors).toEqual([])
    expect(appErrors).toHaveLength(1)
    expect(assigned).toEqual(["http://localhost/about"])
    expect(stamp()).toBeUndefined()
  }))

test("a sessionStorage that throws on write does not reload", () =>
  quiet(async () => {
    Object.defineProperty(globalThis, "sessionStorage", {
      value: {
        getItem: () => null,
        setItem: () => {
          throw new DOMException("denied", "SecurityError")
        },
      },
      configurable: true,
      writable: true,
    })
    const { chunkErrors, updates, navigator } = chunkSetup({
      component: flaky({ default: "about" }, 2),
      errorPage: "E",
    })
    await navigator.navigate("/about")
    expect(chunkErrors.map(({ reload }) => reload)).toEqual([false])
    expect(assigned).toEqual([])
    expect(updates).toEqual([{ route: "error", status: 503 }])
  }))
