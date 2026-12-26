import { afterEach, beforeEach, expect, test } from "bun:test"
import { navigateTo, setNavigateTarget } from "../redirect.ts"
import { activeStore, setErrorStore } from "../error-store.ts"
import { setPageLayout } from "../page-layout.ts"
import { islandHost, setIslandHost } from "../island-host.ts"
import { FEATURE_CHUNKS } from "../features.ts"
import type { Navigator } from "./index.ts"
import { startPreviewMode, type DraftPage } from "../preview.ts"
import {
  actionSetup,
  windowListeners,
  AnchorStub,
  documentListeners,
  entry,
  pop,
  until,
  assigned,
  bindNavigator,
  flaky,
  install,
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

test("a late refresh chunk installs no reconnect listener after destroy", async () => {
  const original = FEATURE_CHUNKS.refresh
  const gate = Promise.withResolvers<void>()
  FEATURE_CHUNKS.refresh = (async () => (await gate.promise, original())) as typeof original
  try {
    const { navigator } = setup(async () => routesAnswer({}), {
      features: { refresh: undefined },
      data: { refreshOnReconnect: true },
    })
    const pending = navigator.refresh()
    navigator.destroy()
    const before = windowListeners.get("online")?.length ?? 0
    gate.resolve()
    await pending
    expect(windowListeners.get("online")?.length ?? 0).toBe(before)
  } finally {
    FEATURE_CHUNKS.refresh = original
  }
})

test("destroy releases only the current navigator's global targets", async () => {
  const key = Symbol.for("hamur.draftPage")
  const mount = () => {
    const app = testApp()
    startPreviewMode(app, true)
    const { navigator } = setup(async () => routesAnswer({}), { app })
    setNavigateTarget({ navigator, href: String, origin: location.href })
    setIslandHost({ navigator, route: () => navigator.currentRoute })
    setErrorStore(app.error)
    return { navigator, app }
  }
  const first = mount()
  const second = mount()
  first.navigator.destroy()
  expect(first.app.error).toBeUndefined()
  expect(activeStore).toBe(second.app.error)
  expect(islandHost()?.navigator).toBe(second.navigator)
  expect(Reflect.get(globalThis, key)).toBeDefined()
  await navigateTo("/plain")
  expect(second.navigator.currentRoute.name).toBe("plain")
  second.navigator.destroy()
  expect(activeStore).toBeUndefined()
  expect(islandHost()).toBeUndefined()
  expect(Reflect.get(globalThis, key)).toBeUndefined()
  expect(() => setPageLayout(false)).toThrow()
  expect(() => navigateTo("/plain")).toThrow()
})
