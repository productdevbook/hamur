import { afterEach, beforeEach, expect, test } from "bun:test"
import { FEATURE_CHUNKS } from "../features.ts"
import type { Navigator } from "./index.ts"
import * as loadersFeature from "./loaders.ts"
import { startPreviewMode, type DraftPage } from "../preview.ts"
import {
  actionSetup,
  AnchorStub,
  documentListeners,
  entry,
  pop,
  until,
  assigned,
  bindNavigator,
  flaky,
  install,
  loadPage,
  page,
  quiet,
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

const LAZY = { features: { navigate: undefined } }
const LOADS = [page("index", "/"), page("plain", "/plain"), loadPage("slow", "/slow")]

/** Counts the loads of the navigation chunk while `run` runs. */
async function counted(run: (loads: () => number) => Promise<void>): Promise<void> {
  const original = FEATURE_CHUNKS.navigate
  let loads = 0
  FEATURE_CHUNKS.navigate = (() => (loads++, original())) as typeof original
  try {
    await run(() => loads)
  } finally {
    FEATURE_CHUNKS.navigate = original
  }
}

test("a navigator that does not navigate, prefetch or refresh loads no navigation chunk", () =>
  counted(async (loads) => {
    setup(async () => routesAnswer({}), LAZY)
    await settle()
    expect(loads()).toBe(0)
  }))

test("under draft mode the chunk loads with the page, whose data is the values of its reads by route and name", () =>
  counted(async (loads) => {
    const key = Symbol.for("hamur.draftPage")
    const app = testApp()
    startPreviewMode(app, true)
    const data = { $async: { list: { data: { title: "Home" } } } }
    const reads = { index: { post: { title: "Home" } } }
    const payload = { route: "index", data, reads, state: {}, config: {}, serverRendered: true }
    try {
      actionSetup(async () => routesAnswer({}), { ...LAZY, app, payload })
      await settle()
      expect(loads()).toBe(1)
      const shared = (globalThis as Record<symbol, unknown>)[key] as DraftPage
      expect(shared.data()).toEqual({ index: { post: { title: "Home" } } })
    } finally {
      delete (globalThis as Record<symbol, unknown>)[key]
    }
  }))

test("the first navigate() loads the navigation chunk once and navigates as with it installed", () =>
  counted(async (loads) => {
    const { updates, navigator } = setup(async () => routesAnswer({ slow: {} }), LAZY)
    await navigator.navigate("/plain")
    expect(loads()).toBe(1)
    expect(updates.at(-1)).toEqual({ route: "plain", data: {}, path: "/plain" })
    expect(navigator.currentRoute.path).toBe("/plain")
    await navigator.navigate("/slow")
    expect(loads()).toBe(1)
    expect(navigator.currentRoute.path).toBe("/slow")
  }))

test("two navigations asked before the chunk is there run in order, and the later one is shown", () =>
  counted(async (loads) => {
    const { updates, navigator } = setup(async () => routesAnswer({ slow: {} }), LAZY)
    await Promise.all([navigator.navigate("/plain"), navigator.navigate("/slow")])
    expect(loads()).toBe(1)
    expect(navigator.currentRoute.path).toBe("/slow")
    expect(updates.at(-1)?.route).toBe("slow")
  }))

test("router.prefetch() loads the navigation chunk and prefetches", () =>
  counted(async (loads) => {
    const { navigator } = setup(async () => routesAnswer({}), LAZY)
    const result = await navigator.prefetch("/plain")
    expect(loads()).toBe(1)
    expect(result.type).not.toBe("error")
  }))

test("a navigation chunk that fails to load loads the target as a document, and replace() replaces it", () =>
  quiet(async () => {
    const original = FEATURE_CHUNKS.navigate
    FEATURE_CHUNKS.navigate = flaky(undefined as never, 4) as unknown as typeof original
    try {
      const { updates, navigator } = setup(async () => routesAnswer({}), LAZY)
      await navigator.navigate("/plain")
      await navigator.replace("/slow")
      expect(assigned).toEqual(["http://localhost/plain", "replace http://localhost/slow"])
      expect(updates).toEqual([])
    } finally {
      FEATURE_CHUNKS.navigate = original
    }
  }))

test("a prefetch whose navigation chunk fails to load answers an error", () =>
  quiet(async () => {
    const original = FEATURE_CHUNKS.navigate
    FEATURE_CHUNKS.navigate = flaky(undefined as never, 2) as unknown as typeof original
    try {
      const { navigator } = setup(async () => routesAnswer({}), LAZY)
      expect((await navigator.prefetch("/plain")).type).toBe("error")
    } finally {
      FEATURE_CHUNKS.navigate = original
    }
  }))

test("what runs the loads loads beside the navigation chunk, once, and fills the next page's data", () =>
  counted(async (loads) => {
    let imports = 0
    const importLoads = () => (imports++, loadersFeature.importLoads())
    const { updates, navigator } = setup(async () => routesAnswer({ slow: { n: 1 } }), {
      routes: LOADS,
      features: { navigate: undefined, loads: undefined, loaders: { ...loadersFeature, importLoads } },
    })
    await settle()
    expect([loads(), imports]).toEqual([0, 0])
    await navigator.navigate("/slow")
    expect(updates.at(-1)).toEqual({ route: "slow", data: { slow: { n: 1 } }, path: "/slow" })
    await navigator.navigate("/plain")
    await navigator.navigate("/slow")
    expect([loads(), imports]).toEqual([1, 1])
  }))

test("a chunk of the loads that fails to load loads the target as a document", () =>
  quiet(async () => {
    const importLoads = flaky(await loadersFeature.importLoads(), 2)
    const { updates, navigator } = setup(async () => routesAnswer({ slow: {} }), {
      routes: LOADS,
      features: { loads: undefined, loaders: { ...loadersFeature, importLoads } },
    })
    await navigator.navigate("/slow")
    expect(assigned).toEqual(["http://localhost/slow"])
    expect(updates).toEqual([])
  }))

test("Back and Forward supersede an immediate click while the navigation chunk loads", async () => {
  const original = FEATURE_CHUNKS.navigate
  const held = Promise.withResolvers<void>()
  const previous = Object.getOwnPropertyDescriptor(globalThis, "HTMLAnchorElement")
  let loading = false
  FEATURE_CHUNKS.navigate = (async () => {
    loading = true
    await held.promise
    return original()
  }) as typeof original
  try {
    const { updates, navigator } = setup(async () => routesAnswer({ slow: {} }), LAZY)
    const home = entry()
    Object.defineProperty(globalThis, "HTMLAnchorElement", { value: AnchorStub, configurable: true })
    const anchor = new AnchorStub("/plain")
    let prevented = false
    for (const listener of documentListeners.get("click") ?? [])
      listener({
        target: { closest: () => anchor },
        composedPath: () => [anchor],
        button: 0,
        preventDefault: () => (prevented = true),
      } as never)
    expect(prevented).toBe(true)
    await until(() => loading)
    pop("/slow", { hamurKey: "previous", hamurIndex: home.hamurIndex - 1 })
    expect(new URL(location.href).pathname).toBe("/slow")
    pop("/", home)
    held.resolve()
    await until(() => navigator.get().state === "idle")
    await settle()
    expect(updates).toEqual([])
    expect(new URL(location.href).pathname).toBe("/")
    expect(assigned).toEqual([])
  } finally {
    if (previous) Object.defineProperty(globalThis, "HTMLAnchorElement", previous)
    else Reflect.deleteProperty(globalThis, "HTMLAnchorElement")
    held.resolve()
    FEATURE_CHUNKS.navigate = original
  }
})
